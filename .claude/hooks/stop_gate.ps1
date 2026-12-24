$ErrorActionPreference = "Stop"

Write-Host "[Stop Hook] Running TypeScript check..."
npx tsc --noEmit
if ($LASTEXITCODE -ne 0) {
  [Console]::Error.WriteLine("BLOCKED [Stop]: npx tsc --noEmit failed.")
  exit 2
}

Write-Host "[Stop Hook] Running Vite production build..."
npm run build
if ($LASTEXITCODE -ne 0) {
  [Console]::Error.WriteLine("BLOCKED [Stop]: npm run build failed.")
  exit 2
}

Write-Host "[Stop Hook] Quality gates passed."
exit 0