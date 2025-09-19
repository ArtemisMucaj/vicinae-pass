import {
  List,
  ActionPanel,
  Action,
  Clipboard,
  showToast,
  Toast,
  closeMainWindow,
} from "@vicinae/api";
import { useEffect, useState } from "react";
import * as fs from "fs";
import * as path from "path";
import { execFileSync } from "child_process";

export default function SimpleList() {
  const [entries, setEntries] = useState<PassEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const loaded = loadPassEntries();
      setEntries(loaded);
    } catch (e: any) {
      setError(e?.message || "Failed to read password store");
    }
  }, []);

  return (
    <List
      searchBarPlaceholder="Search passwords"
      isLoading={entries.length === 0 && !error}
    >
      <List.Section title={"Passwords"}>
        {error && (
          <List.Item
            key="error"
            title="Error loading passwords"
            subtitle={error}
          />
        )}
        {!error && entries.length === 0 && (
          <List.Item
            key="empty"
            title="No .gpg password entries found"
            subtitle="Check your ~/.password-store directory"
          />
        )}
        {entries.map((pass) => (
          <List.Item
            key={pass.name}
            title={pass.name.replace(/\.gpg$/i, "")}
            subtitle={pass.name.endsWith(".gpg") ? "" : pass.name}
            actions={
              <ActionPanel>
                <Action
                  title="Copy password"
                  onAction={async () => {
                    try {
                      const entryName = pass.name.replace(/\.gpg$/i, "");
                      const output = execFileSync("pass", [entryName], {
                        encoding: "utf8",
                      }).trim();
                      await Clipboard.copy(output, { concealed: true });
                      await showToast({
                        style: Toast.Style.Success,
                        title: "Password copied",
                      });
                      await closeMainWindow();
                    } catch (e: any) {
                      await showToast({
                        style: Toast.Style.Failure,
                        title: "Failed to copy password",
                        message: e?.message || "Unknown error",
                      });
                    }
                  }}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}

type PassEntry = {
  name: string;
};

const PASS_STORE_DIR =
  process.env.PASS_STORE_DIR ||
  path.join(
    process.env.HOME || process.env.USERPROFILE || "",
    ".password-store",
  );

function loadPassEntries(): PassEntry[] {
  try {
    if (!PASS_STORE_DIR || !fs.existsSync(PASS_STORE_DIR)) {
      return [];
    }
    const acc: PassEntry[] = [];
    collectGpgFiles(PASS_STORE_DIR, PASS_STORE_DIR, acc);
    acc.sort((a, b) => a.name.localeCompare(b.name));
    return acc;
  } catch {
    return [];
  }
}

function collectGpgFiles(
  currentDir: string,
  baseDir: string,
  acc: PassEntry[],
) {
  const dirents = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const d of dirents) {
    const full = path.join(currentDir, d.name);
    if (d.isDirectory()) {
      collectGpgFiles(full, baseDir, acc);
    } else if (d.isFile() && d.name.endsWith(".gpg")) {
      const rel = path.relative(baseDir, full);
      acc.push({ name: rel });
    }
  }
}
