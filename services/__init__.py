# services/__init__.py
# Makes `services` a proper Python package so imports work both
# when running from the project root and from inside the package.

# services/__init__.py
# Makes `services` a proper Python package so imports work both
# when running from the project root and from inside the package.

from . import ensemble_predictor  # noqa: F401 – expose for convenience

