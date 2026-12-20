using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;

// Older feed readers require a Windows EXE even when using the Fast Start ZIP.
// Install the exact fresh archive once. All later launches use current.txt.
class FastSetup {
    const string Launcher = "Pokemon Chuyen Sinh.exe";
    [STAThread]
    static int Main(string[] args) {
        bool verify = args.Length == 1 && args[0] == "--verify";
        try {
            var assembly = Assembly.GetExecutingAssembly();
            if (verify) {
                using (var stream = assembly.GetManifestResourceStream("fast.zip"))
                using (var sha = SHA256.Create())
                using (var reader = new StreamReader(assembly.GetManifestResourceStream("fast.sha")))
                    return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant() == reader.ReadToEnd().Trim() ? 0 : 2;
            }
            string dest = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs", "PKMSVV-Fast-" + assembly.ManifestModule.ModuleVersionId.ToString("N").Substring(0, 12));
            string exe = Path.Combine(dest, Launcher);
            if (!File.Exists(exe)) {
                if (MessageBox.Show("Cài Fast Start vào " + dest + "?\nSau khi cài, mở game bằng " + Launcher + ".",
                    "Pokémon Chuyển Sinh 4.1", MessageBoxButtons.OKCancel) != DialogResult.OK) return 0;
                string temp = dest + "-" + Guid.NewGuid().ToString("N");
                Directory.CreateDirectory(temp);
                try {
                    using (var input = assembly.GetManifestResourceStream("fast.zip"))
                    using (var zip = new ZipArchive(input, ZipArchiveMode.Read))
                        zip.ExtractToDirectory(temp);
                    if (!File.Exists(Path.Combine(temp, Launcher)) || !File.Exists(Path.Combine(temp,"GameData","current.txt")))
                        throw new InvalidDataException("Fast Start archive incomplete");
                    Directory.Move(temp, dest);
                } finally {
                    if (Directory.Exists(temp)) Directory.Delete(temp, true);
                }
                Process.Start("explorer.exe", "/select,\"" + exe + "\"");
            }
            Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = dest, UseShellExecute = true });
            return 0;
        } catch (Exception e) {
            if (!verify) MessageBox.Show(e.Message, "Fast Start");
            return 1;
        }
    }
}
