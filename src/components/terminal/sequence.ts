import type { TerminalHeroProps } from "./commands";

export const REVEAL_MS = 2100;
const REPLAY_MS = 10_000 - REVEAL_MS;
const SUCCESS_HOLD_MS = 600;

export const ansi = (code: number, text: string) => `\x1b[${code}m${text}\x1b[0m`;
export const guest = `${ansi(92, "guest@local")}:${ansi(94, "~")}$ `;
const admin = `${ansi(92, "admin@local")}:${ansi(94, "~")}$ `;
const remote = `${ansi(92, "muja@edge")}:${ansi(94, "~/site")}$ `;

// A scripted incident, confined to the emulator. All counts come from the current snapshot.
export function sequence(
  { content, paperCount }: TerminalHeroProps,
  alternate: boolean,
  columns = 100,
) {
  const events: { at: number; text: string }[] = [];
  let at = 0;
  function write(text: string, pause = 0) {
    at += pause;
    events.push({ at, text });
  }
  function command(prompt: string, cmd: string, pause = 210) {
    write(prompt, pause);
    for (const char of cmd) write(char, char === " " ? 62 : 27 + Math.floor(Math.random() * 11));
    write("\r\n", 120);
  }
  // SSH lands on the hypervisor. The guest cannot accept connections until its
  // kernel has a valid root partition. Its serial log survives a failed boot.
  const badRoot = alternate ? "nvme0n1p2" : "sda2";
  const disk = alternate ? "2c1a930f" : "54e2b718";
  const part = `${disk}-02`;
  write(`${guest}curl -Is https://mujakayadan.com\r\n`);
  write(`${ansi(91, "HTTP/2 502")}\r\n`, 370);
  write(`${ansi(90, "server: nginx")}\r\n\r\n`);
  write(`${admin}${ansi(96, "Don't worry, Muja is here.")}\r\n\r\n`, 600);
  const recoveryStart = events.length;
  command(admin, "ssh muja@edge", 2000);
  write(`${ansi(90, `Last login: ${new Date(Date.now() - 86400000).toUTCString()}`)}\r\n`, 170);
  // Read the message column on narrow terminals to keep device IDs together.
  const narrow = columns < 72;
  command(remote, narrow ? "tail -16 vm/ttyS0.log | cut -c16-" : "tail -16 vm/ttyS0.log");
  const log = (time: string, message: string, delay = 40) =>
    write(`${narrow ? "" : ansi(90, `[    ${time}] `)}${message}\r\n`, delay);
  log("0.412773", "virtio_blk virtio0: [vda] 16777216 512-byte logical blocks", 140);
  log("0.414022", " vda: vda1 vda2");
  log(
    "0.438105",
    ansi(91, `VFS: Cannot open root device "${badRoot}" or unknown-block(0,0): error -6`),
    170,
  );
  log(
    "0.438416",
    'Please append a correct "root=" boot option; here are the available partitions:',
  );
  log("0.438719", "fe00         8388608 vda");
  log("0.439114", `  fe01          131072 vda1 ${disk}-01`);
  log("0.439221", `  fe02         8256512 vda2 ${ansi(93, part)}`, 100);
  log(
    "0.439510",
    ansi(91, "Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)"),
    260,
  );
  log("0.439705", "CPU: 0 PID: 1 Comm: swapper/0 Not tainted 6.6.31 #1");
  log("0.439806", "Call Trace:");
  log("0.439829", " dump_stack_lvl+0x48/0x60");
  log("0.439850", " panic+0x32b/0x360");
  log("0.439895", " mount_root_generic+0x1e2/0x2d0");
  log("0.439918", " prepare_namespace+0x121/0x180");
  log("0.439962", " kernel_init_freeable+0x245/0x280");
  log(
    "0.440102",
    ansi(
      91,
      "---[ end Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0) ]---",
    ),
  );
  command(remote, `make restart ROOT=PARTUUID=${part}`, 1080);
  write(
    `${ansi(90, "qemu-system-x86_64 -enable-kvm -kernel vm/bzImage -drive file=vm/root.raw,format=raw,if=virtio \\")}\r\n`,
    90,
  );
  write(
    `${ansi(90, "  -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:4321-:4321 \\")}\r\n`,
    60,
  );
  write(
    `  -append 'root=${ansi(93, `PARTUUID=${part}`)} ro console=ttyS0' -display none -serial file:vm/ttyS0.log -daemonize\r\n`,
    90,
  );
  write(`${ansi(90, "./vm/wait-ready vm/ttyS0.log")}\r\n`, 60);
  log("0.000000", "Linux version 6.6.31 (muja@edge) #1 SMP x86_64", 260);
  log("0.414022", " vda: vda1 vda2", 240);
  log("0.461058", ansi(92, "VFS: Mounted root (ext4 filesystem) readonly on device 254:2."), 220);
  log("0.470651", "Run /sbin/init as init process", 130);
  write(`[  ${ansi(92, "OK")}  ] Reached target Multi-User System.\r\n`, 300);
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
    write(ansi(96, name.padEnd(7)) + ansi(90, role.padEnd(10)), 155);
    write(ansi(93, "..."), 60);
    write(`\r\x1b[2K${ansi(96, name.padEnd(7))}${ansi(90, role.padEnd(10))}${line}\r\n`, 185);
  }
  write(`${ansi(92, "✓")} http://localhost:4321/\r\n`, 130);
  command(remote, "curl -Is localhost:4321");
  write(`${ansi(92, "HTTP/1.1 200 OK")}\r\n`, 90);
  write("Content-Type: text/html; charset=utf-8\r\n\r\n");
  write(remote);
  // Keep the opening and greeting at normal speed. Fit the recovery into the
  // remaining time even when typing jitter or narrow screens add more delays.
  const start = events[recoveryStart].at;
  const scale = (REPLAY_MS - SUCCESS_HOLD_MS - start) / (at - start);
  for (let i = recoveryStart; i < events.length; i++) {
    const event = events[i];
    event.at = start + Math.round((event.at - start) * scale);
  }
  return { events, duration: REPLAY_MS };
}
