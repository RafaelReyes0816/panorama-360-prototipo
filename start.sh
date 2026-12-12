#!/usr/bin/env bash
# Inicia Probador AR sobre HTTPS con un certificado autofirmado.
#
#   ./start.sh           Servidor de desarrollo con HMR en https://localhost:3000
#   ./start.sh --prod    Compila y sirve la versión de producción en https://localhost:3443
#
# El certificado es autofirmado: el navegador mostrará una advertencia la
# primera vez. Acéptala para que la cámara funcione en otros dispositivos.
set -euo pipefail

cd "$(dirname "$0")"

MODE="dev"
for arg in "$@"; do
  case "$arg" in
    --prod|prod|--preview|preview) MODE="prod" ;;
    --dev|dev) MODE="dev" ;;
    -h|--help)
      sed -n '2,8p' "$0"
      exit 0
      ;;
    *)
      echo "Opción desconocida: $arg" >&2
      echo "Usa --dev (por defecto) o --prod." >&2
      exit 1
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Error: se requiere Node.js 20 o superior." >&2
  exit 1
fi

# El proyecto se instaló con pnpm; npm solo se usa como respaldo.
if command -v pnpm >/dev/null 2>&1; then
  PM="pnpm"
else
  PM="npm"
  echo "Aviso: pnpm no está instalado; se usará npm con --legacy-peer-deps." >&2
fi

if [ ! -d node_modules ]; then
  echo "Instalando dependencias con $PM..."
  if [ "$PM" = "npm" ]; then
    npm install --legacy-peer-deps
  else
    pnpm install
  fi
fi

if [ "$MODE" = "prod" ]; then
  echo "Compilando la aplicación..."
  if [ "$PM" = "npm" ]; then
    npm run build
    echo "Iniciando HTTPS de producción en https://localhost:3443"
    npm run preview:https
  else
    pnpm run build
    echo "Iniciando HTTPS de producción en https://localhost:3443"
    pnpm run preview:https
  fi
else
  echo "Iniciando HTTPS de desarrollo en https://localhost:3000"
  if [ "$PM" = "npm" ]; then
    npm run dev:https
  else
    pnpm run dev:https
  fi
fi
