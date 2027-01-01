# Prints what each run costs. OpenRouter reports its cost in USD. Bakbak reports none, so it is worked out
# from its rates in INR, before 18% GST (the Billing page of https://bakbak.getraya.app, checked 1 Jan 2027).
# Runs are kept in memory, so on serverless a run spread over several instances shows partial totals.
import os
import time

SPEECH_INR_PER_1K_CHARS = {"standard": 0.39, "m1": 0.69}  # text to speech, by voice model
LISTEN_INR_PER_MINUTE = 0.39  # speech to text with the default model, billed per second
KEEP_SECONDS = 10 * 60
try:
    USD_TO_INR = float(os.environ.get("USD_TO_INR") or 0) or 93.77  # approximate, set USD_TO_INR to change it
except ValueError:
    USD_TO_INR = 93.77

_runs = {}  # (caller, goal) -> run in progress
_replies = {}  # (caller, reply text) -> finished run, waiting to be spoken


def _is_number(value):
    return isinstance(value, (int, float))


def _usd(n):
    return f"${n:.6f}"


def _inr(n):
    return f"₹{n:.4f}"


# What Bakbak charges for speaking this text, in INR. An unknown model counts at the highest rate.
def speech_inr(text, model):
    return len(text) / 1000 * SPEECH_INR_PER_1K_CHARS.get(model, max(SPEECH_INR_PER_1K_CHARS.values()))


# What Bakbak charges for transcribing this many seconds of audio, in INR.
def listen_inr(seconds):
    return seconds / 60 * LISTEN_INR_PER_MINUTE


# The cost of one log entry in INR: costUsd from OpenRouter or costInr from Bakbak. None when it is not known.
def log_inr(log):
    return log["costUsd"] * USD_TO_INR if _is_number(log.get("costUsd")) else log.get("costInr")


def _forget_old():
    for runs in (_runs, _replies):
        for key in [key for key, run in runs.items() if time.monotonic() - run["at"] > KEEP_SECONDS]:
            del runs[key]


# One model call. cost is None when OpenRouter did not report it.
def add_model_cost(*, caller, goal, step, cost):
    _forget_old()
    run = (_runs.get((caller, goal)) if step > 1 else None) or {"usd": 0, "calls": 0, "unknown": 0}
    run["at"] = time.monotonic()
    run["calls"] += 1
    if _is_number(cost):
        run["usd"] += cost
    else:
        run["unknown"] += 1
    _runs[caller, goal] = run
    print(f"COST        step {step}: {_usd(cost) if _is_number(cost) else 'not reported'} | run so far: {_usd(run['usd'])}")


# The run ended with DONE or BLOCKED. say is the reply the mic agent will speak next, if any.
def end_run(*, caller, goal, say):
    run = _runs.pop((caller, goal), None)
    if not run:
        return
    if say:
        _replies[caller, say] = run  # the total is printed after /speak
    print(f"COST        {'OpenRouter' if say else 'TOTAL'}: {_model_cost(run)}")


# Bakbak spoke this text. Interrupted replies count in full, as the whole text was sent.
def add_speech_cost(*, caller, text, model):
    speech = speech_inr(text, model)
    print(f"COST        Bakbak: {_inr(speech)} ({len(text)} characters, {model} voice)")
    run = _replies.pop((caller, text), None)
    if run:
        print(f"COST        TOTAL: {_inr(run['usd'] * USD_TO_INR + speech)} = OpenRouter {_model_cost(run)} + Bakbak {_inr(speech)}")


def _model_cost(run):
    unknown = f", {run['unknown']} without a reported cost" if run["unknown"] else ""
    return f"{_usd(run['usd'])} (≈ {_inr(run['usd'] * USD_TO_INR)}, model calls: {run['calls']}{unknown})"
