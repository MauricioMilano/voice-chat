#!/bin/bash

# Inicia o Sidecar Python (Porta 8000)
echo "Iniciando Sidecar Python..."
cd /app/sidecar
python main.py &

# Inicia o Frontend Next.js (Porta 3000)
echo "Iniciando Frontend Next.js..."
cd /app
pnpm start
