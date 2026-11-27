"""Convert observed REST requests to the existing evaluation record contract."""
import json
import re
from urllib.parse import parse_qsl, unquote, urlsplit


def decode_request(method, target, body, routes):
    url = urlsplit(target)
    for name, route in routes.items():
        if method != route["method"]:
            continue
        keys = re.findall(r":([a-z_]+)", route["path"])
        pattern = re.sub(r":[a-z_]+", "([^/]+)", route["path"])
        match = re.fullmatch(pattern, url.path)
        if not match:
            continue
        args = json.loads(body) if body else {}
        for key, value in parse_qsl(url.query, keep_blank_values=True):
            if key in {"min_price", "max_price", "max_delivery_days", "page", "limit"}:
                value = int(value)
            elif key == "in_stock":
                value = value == "true"
            args[key] = value
        args.update(zip(keys, map(unquote, match.groups())))
        return name, args
    raise ValueError("Unrecognized CLI REST operation")
