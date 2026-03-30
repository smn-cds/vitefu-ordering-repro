import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const repoRoot = fileURLToPath(new URL(".", import.meta.url))
const appRoot = path.join(repoRoot, "packages/app")

const originalAccess = fs.access.bind(fs)
const originalReadFile = fs.readFile.bind(fs)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const isFrameworkPackageName = (name) => name.startsWith("framework-")

const delaysForRunA = {
  "framework-a": 40,
  "framework-b": 0,
  "leaf-alpha": 60,
  "leaf-beta": 10,
  "leaf-gamma": 20,
  "leaf-delta": 50,
}

const delaysForRunB = {
  "framework-a": 0,
  "framework-b": 40,
  "leaf-alpha": 10,
  "leaf-beta": 60,
  "leaf-gamma": 50,
  "leaf-delta": 20,
}

function findDelay(targetPath, delays) {
  const normalized = String(targetPath).replaceAll("\\", "/")

  for (const [packageName, delay] of Object.entries(delays)) {
    if (normalized.includes(`/${packageName}/package.json`)) {
      return delay
    }
  }

  return 0
}

function patchFilesystemDelays(delays) {
  fs.access = async (targetPath, ...args) => {
    const delay = findDelay(targetPath, delays)
    if (delay > 0) await sleep(delay)
    return originalAccess(targetPath, ...args)
  }

  fs.readFile = async (targetPath, ...args) => {
    const delay = findDelay(targetPath, delays)
    if (delay > 0) await sleep(delay)
    return originalReadFile(targetPath, ...args)
  }
}

function restoreFilesystem() {
  fs.access = originalAccess
  fs.readFile = originalReadFile
}

async function crawlWithDelays(delays) {
  patchFilesystemDelays(delays)

  try {
    const { crawlFrameworkPkgs } = await import("vitefu")

    return await crawlFrameworkPkgs({
      root: appRoot,
      isBuild: false,
      isFrameworkPkgByName(name) {
        if (isFrameworkPackageName(name)) return true
      },
      isFrameworkPkgByJson(pkgJson) {
        return isFrameworkPackageName(pkgJson.name)
      },
    })
  } finally {
    restoreFilesystem()
  }
}

const runA = await crawlWithDelays(delaysForRunA)
const runB = await crawlWithDelays(delaysForRunB)

console.log("Run A ssr.external:")
console.log(JSON.stringify(runA.ssr.external, null, 2))
console.log("")
console.log("Run B ssr.external:")
console.log(JSON.stringify(runB.ssr.external, null, 2))
console.log("")

assert.deepEqual([...runA.ssr.external].sort(), [...runB.ssr.external].sort())

if (JSON.stringify(runA.ssr.external) === JSON.stringify(runB.ssr.external)) {
  console.error("Reproduction failed: vitefu returned the same order twice.")
  process.exit(1)
}

console.log(
  "Reproduction succeeded: vitefu returned the same members in a different order.",
)
