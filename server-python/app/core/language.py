# "hi-IN" -> "Hindi (India)", in English. Node has this built in as Intl.DisplayNames.
import re

from babel import Locale

_TAG = re.compile(r"([a-z]{2,3}|[a-z]{5,8})(?:-([a-z]{4}))?(?:-([a-z]{2}|[0-9]{3}))?", re.I | re.A)


def language_name(tag) -> str:
    match = _TAG.fullmatch(tag) if isinstance(tag, str) else None
    if not match:
        raise ValueError(f"Invalid language: {tag}")
    language, script, region = match.groups()
    language, script, region = language.lower(), script and script.title(), region and region.upper()
    english = Locale("en")
    name = english.languages.get(language, language)
    # Some pairs have a name of their own: en-US is "American English".
    if script and f"{language}_{script}" in english.languages:
        name, script = english.languages[f"{language}_{script}"], None
    elif region and f"{language}_{region}" in english.languages:
        name, region = english.languages[f"{language}_{region}"], None
    details = [script and english.scripts.get(script, script), region and english.territories.get(region, region)]
    details = ", ".join(filter(None, details)).replace("(", "[").replace(")", "]")
    return f"{name} ({details})" if details else name
