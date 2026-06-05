import os
import shutil
import socket
import subprocess
import sys
import zipfile
import importlib.util
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parent
PACKAGE_DIR = PROJECT_DIR / "lambda-package"
OUTPUT_ZIP = PROJECT_DIR / "lambda-deployment.zip"
APP_FILES = ["server.py", "lambda_handler.py", "context.py", "resourses.py"]
DOCKER_IMAGE = "public.ecr.aws/lambda/python:3.12"
DOCKER_PLATFORM = "linux/amd64"
DOCKER_SOCKET = Path.home() / ".docker" / "run" / "docker.sock"


def docker_is_available() -> bool:
    docker_path = shutil.which("docker")
    if not docker_path:
        return False

    if not DOCKER_SOCKET.exists():
        return False

    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(1)
            client.connect(str(DOCKER_SOCKET))
        return True
    except OSError:
        return False


def clean_package_artifacts() -> None:
    if PACKAGE_DIR.exists():
        shutil.rmtree(PACKAGE_DIR)
    if OUTPUT_ZIP.exists():
        OUTPUT_ZIP.unlink()

    PACKAGE_DIR.mkdir(parents=True)


def install_dependencies_with_docker() -> None:
    print("Installing dependencies for Lambda runtime with Docker...")
    subprocess.run(
        [
            "docker",
            "run",
            "--rm",
            "-v",
            f"{PROJECT_DIR}:/var/task",
            "--platform",
            DOCKER_PLATFORM,
            "--entrypoint",
            "",
            DOCKER_IMAGE,
            "/bin/sh",
            "-c",
            "pip install --target /var/task/lambda-package -r /var/task/requirements.txt "
            "--platform manylinux2014_x86_64 --only-binary=:all: --upgrade",
        ],
        check=True,
        cwd=PROJECT_DIR,
    )


def install_dependencies_with_pip() -> None:
    print("Docker is unavailable. Installing Lambda-compatible wheels with pip.")
    if importlib.util.find_spec("pip") is None:
        print("Bootstrapping pip into the current Python environment...")
        subprocess.run(
            [sys.executable, "-m", "ensurepip", "--upgrade"],
            check=True,
            cwd=PROJECT_DIR,
        )

    subprocess.run(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "--target",
            str(PACKAGE_DIR),
            "-r",
            str(PROJECT_DIR / "requirements.txt"),
            "--platform",
            "manylinux2014_x86_64",
            "--implementation",
            "cp",
            "--python-version",
            "3.12",
            "--abi",
            "cp312",
            "--only-binary=:all:",
            "--upgrade",
        ],
        check=True,
        cwd=PROJECT_DIR,
    )


def copy_application_files() -> None:
    print("Copying application files...")
    for file_name in APP_FILES:
        source = PROJECT_DIR / file_name
        if source.exists():
            shutil.copy2(source, PACKAGE_DIR / file_name)
        else:
            raise FileNotFoundError(f"Required application file is missing: {source}")

    data_dir = PROJECT_DIR / "data"
    if data_dir.exists():
        shutil.copytree(data_dir, PACKAGE_DIR / "data")


def create_zip() -> None:
    print("Creating zip file...")
    with zipfile.ZipFile(OUTPUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zipf:
        for file_path in PACKAGE_DIR.rglob("*"):
            if file_path.is_file():
                arcname = file_path.relative_to(PACKAGE_DIR)
                zipf.write(file_path, arcname)


def print_uv_hint() -> None:
    active_env = os.environ.get("VIRTUAL_ENV")
    project_env = PROJECT_DIR / ".venv"

    if active_env and Path(active_env).resolve() != project_env.resolve():
        print(
            "Note: active VIRTUAL_ENV does not match backend/.venv. "
            "Run this script with `python backend/deploy.py` or `cd backend && uv run --active python deploy.py` "
            "to avoid uv ignoring the current environment."
        )


def main() -> None:
    os.chdir(PROJECT_DIR)
    print_uv_hint()
    print("Creating Lambda deployment package...")
    clean_package_artifacts()

    try:
        if docker_is_available():
            install_dependencies_with_docker()
        else:
            install_dependencies_with_pip()
    except subprocess.CalledProcessError as exc:
        raise SystemExit(
            "Dependency installation failed. "
            "If pip cannot resolve Lambda-compatible wheels, start Docker Desktop and rerun packaging."
        ) from exc

    copy_application_files()
    create_zip()

    size_mb = OUTPUT_ZIP.stat().st_size / (1024 * 1024)
    print(f"Created {OUTPUT_ZIP.name} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
