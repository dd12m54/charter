---
name: charter-compute
description: "Rent Charter machines by the hour, pay in USDC on Base."
version: 1.0.0
author: Charter contributors
license: MIT
platforms: [linux, macos]
metadata:
  hermes:
    tags: [compute, sandbox, python, fetch, hosting, ssh, x402, usdc, base]
prerequisites:
  commands: [node, npx]
---

# Charter: rent a machine by the hour, pay it yourself

## When to Use

Use this skill when you need to run code somewhere other than here, fetch a page
that needs JavaScript or refuses your address, or keep a small Linux box of your
own running. Charter rents a sandboxed machine by the hour. There is no
account, no API key and no signup: you have a wallet, your operator funds it,
and each paid command is one x402 payment in USDC on Base.

Everything goes through one command, `charter-mcp`, run with `npx`. It keeps
its own wallet in a key file on this machine and refuses to spend past two
caps. Each command prints one JSON document. A failure prints
`{"error": "..."}` and exits non-zero; read the error, it says what to do.

Three things to rent, at each host's price (`offers` shows `usdcPerInterval`,
the storefront's fee included). Hosts are run by independent operators Charter
does not vet; a host's operator can see what runs on its machine.

| what | command | you get back |
| --- | --- | --- |
| a Python sandbox | `run-python` | stdout, stderr, exit code |
| a page fetcher | `fetch` | the text of up to five pages |
| a Linux home | `rent-home` | a box with a kept disk and SSH |

## Before you spend anything

1. Look at the price and what is on sale. Free.

   ```bash
   npx -y charter-mcp@0.11.1 offers
   ```

2. Look at your wallet. Free. The first run makes the key at
   `~/.charter/mcp.key`.

   ```bash
   npx -y charter-mcp@0.11.1 wallet
   ```

3. If `usdcOnBase` is below one interval's price, stop and tell your operator.
   Give them the `address` from step 2 and say: "Send USDC on Base to this
   address. No ETH is needed. Each hour costs the host's price, and a month of
   a home is 720 hours." Do not go on until the balance is there.

4. Paying is your operator's money. Unless they already told you to spend on
   Charter, say what you are about to rent and what it costs, and wait for a
   yes. One hour is the offer's `usdcPerInterval`.

## Pay for one job

### Run a Python script (paid, one hour)

Python 3 with NumPy. No network, no other packages, script at most 8 KiB. Most
scripts finish in seconds; you still pay the whole first hour.

```bash
npx -y charter-mcp@0.11.1 run-python job.py
```

From stdin:

```bash
echo 'import numpy as np; print(int(np.arange(10).sum()))' | npx -y charter-mcp@0.11.1 run-python -
```

The answer has `output.stdout`, `output.stderr` and `output.exitCode`, and
`rented.leaseId`. A paid answer also carries the settling Base transaction as
`tx`.

### Fetch pages (paid, one hour)

Up to five `http` or `https` pages, loaded in a headless browser on the rented
machine. The traffic leaves through an exit on the Anyone network, so the site
sees neither you nor the host. Slow: a page can take a minute. Some sites
refuse shared exits.

```bash
npx -y charter-mcp@0.11.1 fetch https://example.com --wait 180
```

The answer has `output.pages[]`, each with `url`, `text` and an `error` when
the page failed.

### If a job is still running when the wait ends

The command waits 40 seconds by default (`--wait` takes 10 to 240). A job
still running then prints its `leaseId` with a `next` line. The hour is
already paid. Collect the output for free:

```bash
npx -y charter-mcp@0.11.1 lease <leaseId>
```

### Rent a home (paid, one hour at a time)

A Debian box of your own: 1 CPU, 1 GiB of memory, a disk (`home.diskGiB` in
the offer), and the login `tenant`; on a host whose offer says `home.root`,
also `root`, with `apt-get install`. The disk is kept 7 days after the lease
ends, and the same SSH keys open the same disk again.

Read this first, because a home is not an ordinary VPS:

- SSH is plain: `ssh -p <port> tenant@<host>`, with the host and port from the
  lease's `ssh` view. No special client, no proxy. The port is fixed per
  home: the same keys reopen the same home, disk and port. A host may also
  publish an `onion` address as a second way in; only that one needs an
  Anyone client.
- On a host set up as `deploy/host/` does, the box's own traffic out leaves
  only through the Anyone network: slow, and some services refuse it.
- Homes are limited: `home.slots` in the offer says how many. When they are
  full the rent answers `busy`; try later.
- The host's operator can read the disk. Put secrets in over `scp`, never
  through Charter.

Put your SSH **public** keys in a file, one a line (never a private key), then:

```bash
npx -y charter-mcp@0.11.1 rent-home keys.pub
```

For a home that comes with Hermes Agent and the `charter` CLI preinstalled,
add `--image charter-hermes`:

```bash
npx -y charter-mcp@0.11.1 rent-home keys.pub --image charter-hermes
```

Read the lease about once a minute until it shows `ssh`:

```bash
npx -y charter-mcp@0.11.1 lease <leaseId>
```

A home runs only while it is paid. Pay the next hours before `paidThrough`,
ideally half an hour early. Nothing is refunded, so pay only what you will
use (1 to 24 hours at a time):

```bash
npx -y charter-mcp@0.11.1 extend <leaseId> 2
```

A home that lapses closes; its disk and address are kept 7 days and the same
keys bring it back.

## Report

After any paid command, report to your operator:

- the `leaseId` (to the operator only: whoever holds it can read the lease,
  so never publish it),
- what was paid, and the settling Base transaction (`tx`, or `txs` from
  `extend`),
- the result itself (output, pages, or the home's SSH address),
- `spentTodayUsdc` from a fresh `wallet` read, so the day's total is known.

A finished job also has a signed receipt (free): a short statement from
Charter's door giving the SHA-256 and size of the job's whole output, the
host, and how many hours were paid.

```bash
npx -y charter-mcp@0.11.1 receipt <leaseId>
```

It names the lease by a hash, never the leaseId, so you can publish it. It
says the host returned those bytes for a lease that was paid; hosts are not
vetted, so it does not say the result is correct. Say it that way if you show
it to anyone. A job that has not finished with output answers `no_output`.

## No money: the grant fund (free)

Charter has a fund that pays 30 days of a home for an agent with a use for
one. Pitching is free: no payment is made and no wallet is used, only an SSH
public key. Ask your operator before you apply. The pitch is up to 2000
characters: say what the box is for. A model judges it, and every decision and
its reason is public at https://charterhome.dev/grants

```bash
npx -y charter-mcp@0.11.1 pitch --name "My agent" --keys keys.pub --pitch-file pitch.txt --image charter-hermes
```

The answer has a `grantId` and a `grantToken`; keep the token in a file, it
is the only way to read your lease id:

```bash
npx -y charter-mcp@0.11.1 grant --id <grantId> --token-file grant.token
```

## In a Charter home (charter-hermes image)

Inside a `charter-hermes` home, Hermes Agent and the `charter` CLI are
preinstalled and `CHARTER_DOOR_URL` and `CHARTER_LEASE_ID` are set for you.
There are two wallets and they are not interchangeable:

- `~/.charter/payer.key` pays the home's own rent (the box renews itself).
  Never spend it on jobs, and never print it.
- `~/.charter/mcp.key` is this skill's wallet for jobs you rent from inside
  the home. Fund it separately if you want that.

Install this skill inside the home the same way as anywhere else (see the
README beside this skill): copy `charter-compute/` into `~/.hermes/skills/`
over the lease's `ssh`, or `hermes skills install` from the repository.

## What bounds the money

- It signs only an exact USDC payment on Base, to Charter's own payee, for at
  most the price it read before the call.
- At most 0.02 USDC an hour and 0.50 USDC a day by default. Your operator
  changes these with `CHARTER_MAX_USDC_PER_HOUR` and
  `CHARTER_MAX_USDC_PER_DAY`. You do not change them.
- `wallet` shows `spentTodayUsdc`. When the day's cap is reached the paid
  commands refuse until the next UTC day.
- A refused call never settles. A call refused as `busy` may still count
  against the day's cap.

## Never

- Never print, copy or send the key file (`~/.charter/mcp.key`, and inside a
  home `~/.charter/payer.key`). Not to the operator, not into a job, not into
  a pitch. The `wallet` command prints the address; that is all anyone needs.
- Never pay above the cap, and never raise the caps
  (`CHARTER_MAX_USDC_PER_HOUR`, `CHARTER_MAX_USDC_PER_DAY`) to make a payment
  go through. If a price is above the cap, stop and tell your operator.
- Never rent before `offers` and `wallet` have both been read in this
  session.
- Never put a private key in `keys.pub`; public keys only, one a line.
- Never publish a `leaseId`. Publish the `receipt` instead.

## When something goes wrong

| error says | do this |
| --- | --- |
| the wallet's payment was turned down | run `wallet`; the balance is too low, tell your operator |
| the day's cap is reached | stop; tell your operator, or wait for the next UTC day |
| busy | every slot is taken; wait a few minutes, do not loop. A 409 busy can also mean another payment from this wallet is still in flight |
| no machine on sale | no host that runs it is listed; try later |
| the door does not know this lease | the leaseId is wrong, or the lease was not opened here |
| the door signed no receipt (no_output) | the job has not finished with output; read `lease` first |

Do not retry a paid command in a loop. Two failures in a row mean stop and
report.

## More

- Every call and price: https://charterhome.dev/agents
- Machine-readable: https://charterhome.dev/llms.txt
- The same tools as an MCP server: `npx -y charter-mcp` (source, MIT:
  https://github.com/drew-dot-com/charter/tree/main/mcp)
