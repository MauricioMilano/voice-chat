import os
import urllib.request
from pathlib import Path

VOICES_DIR = Path(__file__).parent / "voices"
BASE_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"

# (Nome, Qualidade)
VOICES_TO_ENSURE = [
    ("cadu", "medium"),
    ("jeff", "medium"),
    ("faber", "medium"),
    ("edresson", "low"),
]

def download_file(url, dest):
    print(f"Baixando {url} -> {dest}")
    try:
        urllib.request.urlretrieve(url, dest)
        print("Concluído.")
    except Exception as e:
        print(f"Erro ao baixar {url}: {e}")

def main():
    if not VOICES_DIR.exists():
        VOICES_DIR.mkdir(parents=True)
        print(f"Diretório criado: {VOICES_DIR}")

    for name, quality in VOICES_TO_ENSURE:
        base_filename = f"pt_BR-{name}-{quality}"
        onnx_file = f"{base_filename}.onnx"
        json_file = f"{base_filename}.onnx.json"
        
        # Caminho remoto no Hugging Face
        remote_path = f"pt/pt_BR/{name}/{quality}"
        
        for filename in [onnx_file, json_file]:
            dest_path = VOICES_DIR / filename
            if not dest_path.exists():
                url = f"{BASE_URL}/{remote_path}/{filename}?download=true"
                download_file(url, dest_path)
            else:
                print(f"✓ {filename} já existe.")

if __name__ == "__main__":
    main()
