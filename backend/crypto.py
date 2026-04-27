import base64
import os
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

_ITERATIONS = 480_000


def generate_salt() -> str:
    return os.urandom(32).hex()


def derive_fernet_key(master_password: str, salt_hex: str) -> bytes:
    salt = bytes.fromhex(salt_hex)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=_ITERATIONS,
    )
    key_bytes = kdf.derive(master_password.encode())
    return base64.urlsafe_b64encode(key_bytes)


def encrypt(plaintext: str, fernet_key: bytes) -> str:
    f = Fernet(fernet_key)
    return f.encrypt(plaintext.encode()).decode()


def encrypt_bytes(data: bytes, fernet_key: bytes) -> bytes:
    f = Fernet(fernet_key)
    return f.encrypt(data)


def decrypt(ciphertext: str, fernet_key: bytes) -> str:
    f = Fernet(fernet_key)
    return f.decrypt(ciphertext.encode()).decode()


def decrypt_bytes(data: bytes, fernet_key: bytes) -> bytes:
    f = Fernet(fernet_key)
    return f.decrypt(data)
