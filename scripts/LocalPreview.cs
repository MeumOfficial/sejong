// Development only. Register a private copy of the verified preview, never a Store identity.
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;
using Windows.Management.Deployment;

[assembly: AssemblyTitle("세종 로컬 설치")]
[assembly: AssemblyCompany("NEWEASTART Co.")]

static class LocalPreview {
    const string Title = "세종 로컬 설치";
    const string Name = "NEWEASTART.Sejong.LocalPreview";
    const string Publisher = "CN=Sejong Local Preview";
    static readonly string[] Files = {
        "AppxManifest.xml", "Sejong.exe", "LICENSE.txt", "NOTICE.txt",
        @"Assets\Square44x44Logo.png", @"Assets\Square150x150Logo.png", @"Assets\StoreLogo.png"
    };

    static void Extract(string folder) {
        Directory.CreateDirectory(Path.Combine(folder, "Assets"));
        foreach (string file in Files) {
            using (var data = Assembly.GetExecutingAssembly().GetManifestResourceStream(Path.GetFileName(file)))
            using (var output = new FileStream(Path.Combine(folder, file), FileMode.CreateNew, FileAccess.Write))
                data.CopyTo(output);
        }
    }

    [STAThread]
    static int Main(string[] args) {
        if (args.Length == 2 && args[0] == "--check-extraction") {
            Extract(args[1]);
            return 0;
        }
        Application.EnableVisualStyles();
        if (MessageBox.Show("현재 Windows 계정에 세종 개발판을 설치할까요?\n\n" +
            "설치 후 기본 앱 설정에서 .hwpx → 세종을 선택하세요.\n" +
            "한글(.hwp) 연결은 유지됩니다. 개발판은 자동 업데이트되지 않습니다.",
            Title, MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return 0;
        try {
            string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs", "SejongPreview", Guid.NewGuid().ToString("N"));
            Extract(folder);
            var manager = new PackageManager();
            var manifest = new Uri(Path.Combine(folder, "AppxManifest.xml"));
            var result = manager.RegisterPackageAsync(manifest, null, DeploymentOptions.DevelopmentMode)
                .AsTask().GetAwaiter().GetResult();
            if (result.ExtendedErrorCode != null) throw new Exception(result.ErrorText, result.ExtendedErrorCode);
            var app = manager.FindPackagesForUser("", Name, Publisher).Single(
                p => String.Equals(p.InstalledLocation.Path, folder, StringComparison.OrdinalIgnoreCase));
            var uri = "ms-settings:defaultapps?registeredAUMID=" + Uri.EscapeDataString(app.Id.FamilyName + "!Sejong");
            try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); }
            catch { MessageBox.Show("설치 완료. 설정 → 앱 → 기본 앱에서 .hwpx를 검색해 세종을 선택하세요.", Title); }
            return 0;
        } catch (Exception ex) {
            MessageBox.Show("세종 설치를 확인할 수 없습니다.\n" + ex.Message + "\n" + ex.HResult.ToString("X8"),
                Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
