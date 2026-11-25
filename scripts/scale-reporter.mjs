import { mkdirSync, writeFileSync } from "node:fs";

export default class ScaleReporter {
  records = [];
  onTestCaseAnnotate(_test, annotation) {
    if (annotation.type !== "scale-evidence") return;
    this.records.push(JSON.parse(annotation.message));
    mkdirSync(".local/spec03", { recursive: true });
    writeFileSync(
      ".local/spec03/scale-measurements.json",
      `${JSON.stringify(this.records, null, 2)}\n`,
    );
  }
}
