import logging
import re

_SENSITIVE_KEYS = re.compile(
    r"(password|passwd|token|secret|key|auth|credential|content|body|pem|private)",
    re.IGNORECASE,
)
_REDACTED = "[REDACTED]"


class SensitiveDataFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = self._scrub(str(record.msg))
        record.args = self._scrub_args(record.args)
        return True

    def _scrub(self, text: str) -> str:
        # Replace JSON-style key:value pairs where key looks sensitive
        return re.sub(
            r'("(?:' + _SENSITIVE_KEYS.pattern + r')"\\s*:\\s*)"[^"]*"',
            r'\1"' + _REDACTED + '"',
            text,
            flags=re.IGNORECASE,
        )

    def _scrub_args(self, args):
        if isinstance(args, dict):
            return {
                _REDACTED if _SENSITIVE_KEYS.search(k) else k: _REDACTED if _SENSITIVE_KEYS.search(k) else v
                for k, v in args.items()
            }
        if isinstance(args, (list, tuple)):
            return type(args)(self._scrub(str(a)) for a in args)
        return args


def configure_logging() -> None:
    sensitive_filter = SensitiveDataFilter()
    for name in ("uvicorn", "uvicorn.access", "uvicorn.error", "fastapi"):
        logger = logging.getLogger(name)
        logger.addFilter(sensitive_filter)

    # Access log format: method path status — no bodies
    logging.getLogger("uvicorn.access").handlers.clear()
    handler = logging.StreamHandler()
    handler.setFormatter(
        logging.Formatter('%(asctime)s %(levelname)s %(name)s: %(message)s', datefmt='%Y-%m-%dT%H:%M:%S')
    )
    handler.addFilter(sensitive_filter)
    logging.getLogger("uvicorn.access").addHandler(handler)
