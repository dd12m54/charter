# Hermes Agent: the Charter skill

`charter-compute/` is a skill in Hermes Agent's own skill format. It teaches a
Hermes agent to rent Charter machines through the `charter-mcp` shell commands
(which print JSON): check `offers` and `wallet` first, rent only within the
caps, and report the lease id and what was paid. The skill text is
[`charter-compute/SKILL.md`](charter-compute/SKILL.md); this README is the
install steps.

You need Node 22 or newer (the skill runs `npx -y charter-mcp@0.11.1`) and a
stock Hermes Agent. The first `wallet` run makes the wallet key at
`~/.charter/mcp.key`; fund the address it prints with USDC on Base. No ETH is
needed. Each hour costs the host's price (`offers` shows it, on the order of
a cent).

## Install on a stock Hermes Agent

From a checkout of this repository:

```bash
cp -r integrations/hermes/charter-compute ~/.hermes/skills/
hermes skills list        # charter-compute shows as local, enabled
```

Or install it from GitHub without a checkout:

```bash
hermes skills install drew-dot-com/charter/integrations/hermes/charter-compute
```

Then start a session with the skill loaded:

```bash
hermes chat --skills charter-compute
```

and ask, for example: "Check which Charter machines are on sale and what my
Charter wallet can spend. Do not rent or pay for anything yet."

## Install inside a charter-hermes home

A home rented with `--image charter-hermes` already runs Hermes Agent and the
`charter` CLI. To give that Hermes this skill, copy the skill directory into
the home over the lease's SSH (host and port from the `lease` command):

```bash
scp -P <port> -r integrations/hermes/charter-compute tenant@<host>:~/.hermes/skills/
ssh -p <port> tenant@<host> 'hermes skills list'
```

Inside the home there are two wallets. `~/.charter/payer.key` pays the home's
own rent and the box renews itself from it; this skill's wallet is
`~/.charter/mcp.key`, for jobs rented from inside the home, and it is funded
separately. The skill says the same, and says never to print either key.

## Never

- Never print, copy or send a key file (`~/.charter/mcp.key`, and inside a
  home `~/.charter/payer.key`). The `wallet` command prints the address;
  that is all anyone needs to fund it.
- Never pay above the cap, and never raise the caps
  (`CHARTER_MAX_USDC_PER_HOUR`, 0.02 USDC by default;
  `CHARTER_MAX_USDC_PER_DAY`, 0.50 USDC by default) to make a payment go
  through. The operator sets them; the agent does not change them.

## Test

The documents are pinned to the CLI they teach by a test that runs on its
own, with no install:

```bash
node --test integrations/hermes/charter-compute.test.mjs
```

It checks that every `charter-mcp@<version>` command and flag shown in the
skill and this README exists in `mcp/src/cli.ts`'s usage text, that the
pinned version equals `mcp/package.json`'s version, that `offers` and
`wallet` come before any paid command, that every paid command sits under a
heading that says it pays, that the caps stated are the CLI defaults, and
that no key material is committed. It is not wired into the root `npm test`;
run it as above.
