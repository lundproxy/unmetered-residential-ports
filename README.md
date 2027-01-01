# Unmetered residential ports

<a href="#get-started"><img src="assets/guide-banner.svg" width="100%" alt="LundProxy — Plan around rotation. Get started."></a>

<a href="#get-started"><img src="assets/get-started.png" width="131" alt="Get started"></a>
<a href="https://www.lundproxy.com/developers/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=unmetered_residential_ports&amp;utm_content=documentation"><img src="assets/documentation.png" width="160" alt="Documentation"></a>
<a href="https://www.lundproxy.com/app/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=unmetered_residential_ports&amp;utm_content=dashboard"><img src="assets/dashboard.png" width="128" alt="Dashboard"></a>
<a href="https://lundproxy.github.io/unlimited-residential-proxies/"><img src="assets/cost-calculator.svg" width="160" alt="Cost calculator"></a>
<a href="https://t.me/lundproxy?text=I'd%20like%20help%20with%20Unmetered%20residential%20ports."><img src="assets/telegram.png" width="117" alt="Telegram"></a>

You have three residential ports, 16 jobs and half an hour. Each job takes four minutes. Does the queue fit? It depends on how far you are into the current rotation window.

[**Open the capacity lab →**](https://lundproxy.github.io/unmetered-residential-ports/) · [Map an assigned port range](https://lundproxy.github.io/unmetered-residential-ports/#gateway)

Compare **Fresh start** and **Mid-cycle**. Select a row to see when jobs can begin. Download the matching Node.js calculator or export the schedule as JSON. Everything runs locally.

## Get started

Use Node.js 24.2+ from the repository root. No npm install, paid account, credentials or network traffic are needed for the calculator.

~~~sh
node examples/capacity.mjs
node examples/capacity.mjs --elapsed 0
node examples/capacity.mjs --ports 4 --jobs 16 --cycle 10 --duration 4 --reserve 1 --elapsed 6 --horizon 30
~~~

Times are whole minutes. The model schedules identical, independent jobs on synchronized ports. It allows **one job at a time per port** to isolate worker schedules. This is a conservative scheduling policy, not a provider-imposed thread limit. Different ports are not a guarantee of different IP addresses.

## Work through a mid-cycle start

The rotation cycle is ten minutes. Six minutes have already elapsed. Reserve the final minute of every cycle for cleanup. The first rotation is four minutes away, leaving only three usable minutes. A four-minute job cannot fit there.

| Minutes from now | Possible starts per port | Jobs on three ports |
| --- | --- | ---: |
| 0–4 | None | 0 |
| 4–14 | +4, +8 | 6 |
| 14–24 | +14, +18 | 6 |
| 24–30 | +24 | 3 |

The last cycle would rotate at minute 34. Its cleanup buffer starts at minute 33, after the deadline, so we do not subtract a second buffer at minute 30. The display shows usable job time in green, spare minutes in blue and reserved minutes in amber.

### How many ports do you need?

Each port supplies five complete slots before the deadline. Three ports give 15 slots and leave one job waiting. A fourth port supplies enough slots for all 16 jobs. If the run starts just after rotation instead, each port supplies six slots and the three original ports suffice.

~~~text
usable end         = min(deadline, next rotation − buffer)
slots in window    = floor(max(0, usable end − start) / job duration)
slots per port     = sum of window slots
minimum ports      = ceil(jobs / slots per port), if slots per port > 0
~~~

If no job fits, the program returns `minimumPorts: null`. Buying more identical ports cannot make a four-minute job finish inside a three-minute window. Try `node examples/capacity.mjs --duration 10` with the default ten-minute cycle and one-minute buffer.

## Supply your own workload

| Flag | Default | Meaning |
| --- | ---: | --- |
| `--ports` | 3 | Assigned ports available to this workload |
| `--jobs` | 16 | Jobs due by the deadline |
| `--cycle` | 10 | Minutes from one scheduled rotation to the next, 3–30 |
| `--duration` | 4 | Minutes to finish a complete job including setup |
| `--reserve` | 1 | Minutes left unused before a rotation |
| `--elapsed` | 6 | Minutes already spent in the current cycle |
| `--horizon` | 30 | Minutes from now until the deadline |

Use a measured duration that includes slower jobs. This model does not predict network speed, retries, or unexpected exit changes. If workers have different workloads or rotation phases, calculate each group separately. The calculator limits the planning horizon to 240 minutes and the port count to 200 for readability. These are **demo limits**, not account limits.

### Call the planner from a scheduler

~~~js
import { capacity, defaults } from './examples/capacity.mjs';

const plan = capacity({ ...defaults, ports: 4 });
console.log(plan.scheduled, plan.remaining); // 16 0
for (const window of plan.windows) {
  console.log(window.start, window.starts, window.scheduled);
}
~~~

`starts` lists potential start times **on one port** relative to now. `scheduled` counts jobs actually assigned across all ports, stopping when the queue is empty. The calculator never launches a job.

## Map the plan to LundProxy

Use the host or IP supplied with your order and the **consecutive port range** actually assigned to it. If the first port were 12001 and you had three ports, the inclusive range would be 12001–12003. The range helper is arithmetic only: it does not provision ports. Keep the assigned endpoint stable while the exit rotates on schedule.

All ports on a package use the same configured region. Do not substitute a Premium Residential regional hostname. Unmetered Residential Ports use timed rotation, whereas an Unlimited Residential Mbps order uses a dedicated port and a shared bandwidth allowance. See [the port setup guide](https://www.lundproxy.com/developers/products/unlimited-residential-proxy/) and [rotation and concurrency details](https://www.lundproxy.com/unlimited-residential-proxy.html). For production, use only permitted workloads and observe the destination's access and rate limits.

## Tests and local preview

The CLI uses only Node.js built-ins. From the project root, run `node --test test/capacity.test.mjs` to check the model alone. To test downloads, layout and offline navigation too:

~~~sh
npm ci --ignore-scripts
npx playwright install chromium --only-shell
npm run build:check
npm test
npm run preview
~~~

Open `preview/index.html` for the portable README or `preview/explorer.html` for the lab. Each file includes both views and can be shared on its own. The static site lives in `docs/`.

The model in `examples/capacity.mjs` is the source of truth. Run `npm run build` after an intentional edit, review `docs/traces.js` and rerun the tests. The browser suite blocks external requests and runs downloaded programs against the local inputs.
