import type { TerminalHeroProps } from "./commands";

export const ansi = (code: number, text: string) => `\x1b[${code}m${text}\x1b[0m`;
export const guest = `${ansi(92, "guest@local")}:${ansi(94, "~")}$ `;
const admin = `${ansi(92, "admin@local")}:${ansi(94, "~")}$ `;
const remote = `${ansi(92, "muja@edge")}:${ansi(94, "~/site")}$ `;

// A scripted incident, confined to the emulator. All counts come from the current snapshot.
export function sequence({ content, paperCount }: TerminalHeroProps, alternate: boolean) {
  const events: { at: number; text: string }[] = [];
  let at = 0;
  function write(text: string, pause = 0) {
    at += pause;
    events.push({ at, text });
  }
  function command(prompt: string, cmd: string) {
    write(prompt, 265);
    for (const char of cmd) write(char, char === " " ? 78 : 36 + Math.floor(Math.random() * 19));
    write("\r\n", 150);
  }
  const file = alternate ? "astro.config.mjs" : "src/pages/index.astro";
  const message = alternate ? "use the defaults" : "remove unused files";
  write(`${guest}curl -Is https://mujakayadan.com\r\n`);
  write(`${ansi(91, "HTTP/1.1 404 Not Found")}\r\n`, 370);
  write(`${ansi(90, "content-length: 0")}\r\n\r\n`);
  write(`${admin}${ansi(96, "Don't worry, Muja is here.")}\r\n\r\n`, 690);
  at += 1250;
  command(admin, "ssh muja@edge");
  write(`${ansi(90, `Last login: ${new Date(Date.now() - 86400000).toUTCString()}`)}\r\n`, 170);
  command(remote, "git show --stat --oneline");
  write(`${ansi(93, alternate ? "31a5def" : "d3ad404")} ${message}\r\n`, 80);
  write(` ${file} | ${ansi(91, "32 --------------")}\r\n`);
  write(" 1 file changed, 32 deletions(-)\r\n");
  at += 590;
  command(remote, "git revert --no-edit HEAD");
  write(`[main 00c0ffe] Revert "${message}"\r\n`, 135);
  write(" 1 file changed, 32 insertions(+)\r\n");
  command(remote, "make -j4 publish");
  write(`${ansi(90, "./agents start atlas quill echo forge")}\r\n`, 65);
  const jobs = [
    [
      "atlas",
      "profile",
      content
        ? `YARBA  ${content.work_experience.length} roles, ${content.projects.length} projects`
        : "using local archive",
    ],
    ["quill", "research", `${paperCount} papers indexed`],
    ["echo", "voice", "portrait + audio tracks ready"],
    ["forge", "render", "/  /papers  /arcade  /system"],
  ];
  for (const [name, role, line] of jobs) {
    write(ansi(96, name.padEnd(7)) + ansi(90, role.padEnd(10)), 200);
    write(ansi(93, "..."), 70);
    write(`\r\x1b[2K${ansi(96, name.padEnd(7))}${ansi(90, role.padEnd(10))}${line}\r\n`, 235);
  }
  write(`${ansi(92, "✓")} http://localhost:4321/\r\n`, 130);
  command(remote, "curl -sI localhost:4321 | head -1");
  write(`${ansi(92, "HTTP/1.1 200 OK")}\r\n`, 90);
  write(remote);
  return { events, duration: at + 820 };
}
