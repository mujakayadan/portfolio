// One command per Enter. Pasted lines stay in the editor for review.
export function printable(value: string) {
  return Array.from(value)
    .filter((c) => {
      const n = c.codePointAt(0) ?? 0;
      return n >= 32 && (n < 127 || n > 159);
    })
    .join("");
}

export class Editor {
  value = "";
  position = 0;
  private history: string[] = [];
  private index = 0;
  private draft = "";
  replace(text: string) {
    this.value = text.slice(0, 300);
    this.position = this.value.length;
  }
  accept() {
    const line = this.value.trim();
    if (line && this.history[0] !== line) this.history = [line, ...this.history.slice(0, 49)];
    this.index = 0;
    this.replace("");
    return line;
  }
  input(data: string) {
    const before = this.value.slice(0, this.position);
    const after = this.value.slice(this.position);
    switch (data) {
      case "\x1b[A":
        if (!this.index) this.draft = this.value;
        if (this.index < this.history.length) this.replace(this.history[this.index++]);
        break;
      case "\x1b[B":
        if (this.index > 0) this.replace(--this.index ? this.history[this.index - 1] : this.draft);
        break;
      case "\x1b[D":
        this.position = Math.max(0, this.position - 1);
        break;
      case "\x1b[C":
        this.position = Math.min(this.value.length, this.position + 1);
        break;
      case "\x01":
      case "\x1b[H":
        this.position = 0;
        break;
      case "\x05":
      case "\x1b[F":
        this.position = this.value.length;
        break;
      case "\x7f":
      case "\b":
        if (this.position) {
          this.value = before.slice(0, -1) + after;
          this.position--;
        }
        break;
      case "\x1b[3~":
        this.value = before + after.slice(1);
        break;
      case "\x15":
        this.value = after;
        this.position = 0;
        break;
      case "\x0b":
        this.value = before;
        break;
      default: {
        if (data.startsWith("\x1b")) return;
        const inserted = printable(data.replace(/[\n\r]+/g, " ")).slice(0, 300 - this.value.length);
        this.value = before + inserted + after;
        this.position += inserted.length;
      }
    }
  }
}
