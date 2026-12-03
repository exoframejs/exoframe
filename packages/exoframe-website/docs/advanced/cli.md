---
sidebar_position: 1
---

# Exoframe CLI

## Exoframe CLI Commands

| Command                          | Description                                                            |
| -------------------------------- | ---------------------------------------------------------------------- |
| `config [options]`               | Generate or update the project config for the current path             |
| `deploy [options] [folder]`      | Deploy the specified folder                                            |
| `endpoint [switch, add, remove]` | Manage endpoints of the Exoframe server                                |
| `login [options]`                | Log into the Exoframe server                                           |
| `list\|ls`                       | List deployed projects on all endpoints                                |
| `logs\|log \<id\>`               | Get logs for an existing deployment or project                         |
| `remove\|rm \<id\>`              | Remove an existing deployment or project                               |
| `secret [add, ls, rm, get]`      | Create, list, remove, or get deployment secrets                        |
| `setup [options] [recipe]`       | Set up a complex recipe deployment                                     |
| `system [command]`               | Execute a given system command (e.g., prune)                           |
| `template [ls, rm]`              | Add, list, or remove deployment templates from the server              |
| `token [add, ls, rm]`            | Generate, list, or remove deployment tokens                            |
| `update [target]`                | Get current versions or update the given target (server, traefik, all) |

## Working with multiple endpoints

Commands work across every endpoint you are logged in to, so you rarely need `endpoint switch`:

- `list`, `secret ls`, `token ls` and `template ls` show results from all endpoints, grouped by endpoint.
- `logs <id>`, `remove <id>` and `secret get <name>` use the endpoint that has the deployment or secret, and ask which one to use when several do.
- `deploy --update` updates the project on the endpoint already running it, and asks when several do.
- Everything else runs on the current endpoint. `update` and `system prune` also accept `--all-endpoints` to run on every endpoint in turn.

Any of these commands accepts `-e, --endpoint <url or host>` to run against one saved endpoint, for example `exoframe logs my-app -e staging.example.com`.
If none of your endpoints has the deployment, the current endpoint is used.

## Exoframe CLI Special Commands

Exoframe CLI also includes several special commands:

- `exoframe logs exoframe-server` - Returns current server logs (only works when running the server as a container)
- `exoframe logs <id> --tail 100` - Returns the last 100 log lines
- `exoframe logs <id> --since 2026-06-08 --until 2026-06-09` - Returns logs for a specific date range
