# Replays the `run:` steps of a GitHub workflow locally, in order, fail-fast.
import sys, os, subprocess, yaml, time
repo, logdir = sys.argv[1], sys.argv[2]
start = int(sys.argv[3]) if len(sys.argv) > 3 else 0
stop = int(sys.argv[4]) if len(sys.argv) > 4 else 10**6   # last step index to run (inclusive)
wf = yaml.safe_load(open(f"{repo}/.github/workflows/build-3ds-pipeline100.yml"))
os.makedirs(logdir, exist_ok=True)
env = dict(os.environ, GITHUB_WORKSPACE=repo, RUNNER_TEMP=f"{logdir}/runner-temp")
os.makedirs(env["RUNNER_TEMP"], exist_ok=True)
env.update(wf.get("env", {}))
for i, step in enumerate(wf["jobs"]["compile"]["steps"]):
    if i > stop:
        break
    if "run" not in step or i < start:
        continue
    t = time.time()
    # GitHub expressions (inputs, tokens) do not exist locally: treat them as empty
    e = dict(env, **{k: ("" if "${{" in str(v) else str(v)) for k, v in step.get("env", {}).items()})
    with open(f"{logdir}/step{i:02d}.log", "w") as f:
        r = subprocess.run(["bash", "-eo", "pipefail", "-c", step["run"]], cwd=repo, env=e, stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
    print(f"STEP {i:02d} rc={r.returncode} {time.time()-t:.0f}s {step['name']}", flush=True)
    if r.returncode:
        sys.exit(1)
print("ALL_STEPS_PASS")
