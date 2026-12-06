using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Reflection;

[assembly: AssemblyTitle("Pokemon Chuyen Sinh")]
[assembly: AssemblyProduct("Pokemon Chuyen Sinh")]
[assembly: AssemblyCompany("Votri Valley")]
[assembly: AssemblyDescription("Pokemon Chuyen Sinh - Fast Start")]
[assembly: AssemblyVersion("1.0.0.0")]

internal static class FastLauncher {
    private static void Plain(string p, bool directory) {
        FileAttributes a = File.GetAttributes(p);
        if ((a & FileAttributes.ReparsePoint) != 0 ||
            ((a & FileAttributes.Directory) != 0) != directory)
            throw new IOException("Invalid game file or folder: " + p);
    }
    private static void Root(string p) {
        DirectoryInfo d = new DirectoryInfo(p);
        if (d.Parent == null) throw new IOException("Extract the game into its own folder.");
        for (; d != null; d = d.Parent) Plain(d.FullName, true);
        string marker = Path.Combine(p, "PKMSVV-FAST.txt");
        Plain(marker, false);
        if (File.ReadAllText(marker).Trim() != "PKMSVV-FAST-1")
            throw new IOException("Invalid Fast Start folder.");
    }
    private static FileStream Lock(string root) {
        string p = Path.Combine(root, "update.lock");
        for (int i=0; i<120; i++) {
            if (File.Exists(p)) Plain(p, false);
            try { return new FileStream(p, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException) { Thread.Sleep(500); }
        }
        throw new IOException("The game is still updating. Please open it again when the update finishes.");
    }
    [STAThread]
    public static int Main() {
        try {
            string home = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory);
            string data = Path.Combine(home, "GameData");
            // The same small launcher also works when installed into the old
            // 3000008 directory by the verified game after an update.
            bool old = File.Exists(Path.Combine(home, "PKMSVV-FAST.txt"));
            bool fresh = File.Exists(Path.Combine(data, "PKMSVV-FAST.txt"));
            if (old == fresh) throw new IOException("Extract the entire Fast Start ZIP before playing.");
            string root = old ? home : data;
            Root(root);
            using (FileStream updateLock = Lock(root)) {
                string pointer = Path.Combine(root, "current.txt");
                Plain(pointer, false);
                string name = File.ReadAllText(pointer).Trim();
                Match m = Regex.Match(name, @"^app-([1-9][0-9]*)(?:-[a-f0-9]{32})?$");
                long build;
                if (!m.Success || !Int64.TryParse(m.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out build))
                    throw new IOException("Invalid current game version.");
                string dir = Path.Combine(root, name);
                Plain(dir, true);
                string metadata = Path.Combine(dir, "PKMSVV-FAST-APP.json");
                Plain(metadata, false);
                var info = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(metadata));
                if (Convert.ToInt64(info["build"], CultureInfo.InvariantCulture) != build ||
                    Convert.ToString(info["format"], CultureInfo.InvariantCulture) != "PKMSVV-FAST-1" ||
                    !Regex.IsMatch(Convert.ToString(info["commit"], CultureInfo.InvariantCulture), @"^[a-f0-9]{40}$"))
                    throw new IOException("Invalid game version identity.");
                Plain(Path.Combine(dir, "resources"), true);
                Plain(Path.Combine(dir, "resources", "app.asar"), false);
                string exe = Path.Combine(dir, "PKMSVV.exe");
                Plain(exe, false);
                // No shell, no PowerShell, no decompression, no console.
                var start = new ProcessStartInfo(exe) { WorkingDirectory = dir, UseShellExecute = false };
                using (Process game = Process.Start(start)) {
                    if (game == null) throw new IOException("Could not open the game.");
                }
            }
            return 0;
        } catch (Exception e) {
            MessageBox.Show("Khong the mo Pokemon Chuyen Sinh.\r\n\r\n" + e.Message,
                "Pokemon Chuyen Sinh", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
