# Use Python base image with Debian Bookworm
FROM python:3.10-slim-bookworm

# Set workdir
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    gnupg \
    build-essential \
    libasound2 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && npm install -g pnpm

# Copy package files and install Node dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy Python requirements and install
COPY sidecar/requirements.txt ./sidecar/requirements.txt
RUN pip install --no-cache-dir -r sidecar/requirements.txt

# Copy the rest of the application
COPY . .

# Run the voice download script during build to bake them into the image
RUN python sidecar/download_voices.py

# Build the Next.js application
RUN pnpm build

# Expose ports for both services
EXPOSE 3000
EXPOSE 8000

# Make start script executable
RUN chmod +x scripts/start.sh

# Start both services
CMD ["./scripts/start.sh"]
