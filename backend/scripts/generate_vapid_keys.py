"""Gera um par de chaves VAPID para Web Push.

Uso:
    python -m scripts.generate_vapid_keys            # imprime as variáveis
    python -m scripts.generate_vapid_keys --write    # grava no .env local
"""
import argparse
import base64
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def _b64(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def generate_keys() -> tuple[str, str]:
    key = ec.generate_private_key(ec.SECP256R1())
    private_der = key.private_bytes(
        serialization.Encoding.DER,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    public_point = key.public_key().public_bytes(
        serialization.Encoding.X962,
        serialization.PublicFormat.UncompressedPoint,
    )
    return _b64(public_point), _b64(private_der)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--write",
        action="store_true",
        help="Grava as chaves no arquivo .env do backend",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Sobrescreve chaves existentes no .env",
    )
    args = parser.parse_args()

    public_key, private_key = generate_keys()
    env_path = Path(__file__).resolve().parent.parent / ".env"
    existing = env_path.read_text() if env_path.exists() else ""

    if args.write:
        if "VAPID_PUBLIC_KEY=" in existing and not args.force:
            print("VAPID já configurado no .env; use --force para trocar.")
            return
        if existing and not existing.endswith("\n"):
            existing += "\n"
        existing += (
            "\n# Web Push (VAPID)\n"
            f"VAPID_PUBLIC_KEY={public_key}\n"
            f"VAPID_PRIVATE_KEY={private_key}\n"
            "VAPID_SUBJECT=mailto:admin@finance.local\n"
        )
        env_path.write_text(existing)
        print("Chaves VAPID gravadas no .env.")
        return

    print(f"VAPID_PUBLIC_KEY={public_key}")
    print(f"VAPID_PRIVATE_KEY={private_key}")
    print("VAPID_SUBJECT=mailto:admin@finance.local")


if __name__ == "__main__":
    main()
