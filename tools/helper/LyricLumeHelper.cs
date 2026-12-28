using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace LyricLumeHelper
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static void Main(string[] args)
        {
            if (args != null && args.Length >= 2 && args[0] == "--diag-file")
            {
                string report = CoreOps.BuildDiagnosticText();
                File.WriteAllText(args[1], report, Encoding.UTF8);
                return;
            }

            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }

    internal class EnvStatus
    {
        public bool SpotifyInstalled;
        public string SpotifyPath;
        public string SpotifyVersion;
        public bool IsStoreSpotify;
        public bool SpicetifyInstalled;
        public string SpicetifyPath;
        public bool ExtensionInstalled;
        public bool PatchActive;
        public bool ProxyRunning;
        public bool UpdateLocked;
        public bool NodeFound;
        public string NodePath;
    }

    internal static class CoreOps
    {
        public static string AppData { get { return Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData); } }
        public static string LocalAppData { get { return Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData); } }
        public static string SpotifyDir { get { return Path.Combine(AppData, "Spotify"); } }
        public static string SpotifyExe { get { return Path.Combine(SpotifyDir, "Spotify.exe"); } }
        public static string SpotifyUpdateDir { get { return Path.Combine(LocalAppData, "Spotify", "Update"); } }
        public static string LyricLumeDir { get { return Path.Combine(LocalAppData, "LyricLume"); } }
        public static string ExtensionFile { get { return Path.Combine(AppData, "spicetify", "Extensions", "lyriclume.js"); } }
        public static string XpuiSpa { get { return Path.Combine(SpotifyDir, "Apps", "xpui.spa"); } }
        public static string XpuiExtFile { get { return Path.Combine(SpotifyDir, "Apps", "xpui", "extensions", "lyriclume.js"); } }
        public static string StartVbs { get { return Path.Combine(LyricLumeDir, "start-hidden.vbs"); } }

        public static string FindExecutable(string name, string[] extraPaths)
        {
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] dirs = pathEnv.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (string d in dirs)
            {
                try
                {
                    string candidate = Path.Combine(d.Trim(), name);
                    if (File.Exists(candidate)) return candidate;
                }
                catch { }
            }
            if (extraPaths != null)
            {
                foreach (string p in extraPaths)
                {
                    if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
                }
            }
            return null;
        }

        public static string FindSpicetify()
        {
            string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            return FindExecutable("spicetify.exe", new string[] {
                Path.Combine(LocalAppData, "spicetify", "spicetify.exe"),
                Path.Combine(userProfile, ".spicetify", "spicetify.exe"),
                Path.Combine(userProfile, "spicetify-cli", "spicetify.exe")
            });
        }

        public static string FindNode()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            return FindExecutable("node.exe", new string[] {
                Path.Combine(pf, "nodejs", "node.exe"),
                Path.Combine(pf86, "nodejs", "node.exe"),
                Path.Combine(LocalAppData, "Programs", "nodejs", "node.exe")
            });
        }

        public static bool IsProxyHealthy(int port)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/health");
                req.Timeout = 800;
                req.ReadWriteTimeout = 800;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                using (StreamReader sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                {
                    string body = sr.ReadToEnd();
                    return resp.StatusCode == HttpStatusCode.OK && body.IndexOf("qqlyrics-proxy", StringComparison.OrdinalIgnoreCase) >= 0;
                }
            }
            catch { }
            return false;
        }

        public static bool IsPortListening(int port)
        {
            try
            {
                using (TcpClient client = new TcpClient())
                {
                    IAsyncResult ar = client.BeginConnect("127.0.0.1", port, null, null);
                    bool ok = ar.AsyncWaitHandle.WaitOne(TimeSpan.FromMilliseconds(350));
                    if (ok && client.Connected)
                    {
                        client.EndConnect(ar);
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        public static bool IsUpdateLocked()
        {
            try
            {
                if (!Directory.Exists(SpotifyUpdateDir)) return false;
                DirectorySecurity sec = Directory.GetAccessControl(SpotifyUpdateDir);
                SecurityIdentifier everyone = new SecurityIdentifier(WellKnownSidType.WorldSid, null);
                AuthorizationRuleCollection rules = sec.GetAccessRules(true, false, typeof(SecurityIdentifier));
                foreach (FileSystemAccessRule rule in rules)
                {
                    if (rule.IdentityReference.Equals(everyone) &&
                        rule.AccessControlType == AccessControlType.Deny &&
                        (rule.FileSystemRights & FileSystemRights.Write) != 0)
                    {
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        public static EnvStatus Inspect()
        {
            EnvStatus s = new EnvStatus();
            s.SpotifyPath = SpotifyExe;
            s.SpotifyInstalled = File.Exists(SpotifyExe);
            if (s.SpotifyInstalled)
            {
                try
                {
                    FileVersionInfo fv = FileVersionInfo.GetVersionInfo(SpotifyExe);
                    s.SpotifyVersion = string.IsNullOrEmpty(fv.ProductVersion) ? fv.FileVersion : fv.ProductVersion;
                }
                catch
                {
                    s.SpotifyVersion = "未知版本";
                }
            }
            else
            {
                s.SpotifyVersion = "未检测到官网版";
                try
                {
                    string pkgs = Path.Combine(LocalAppData, "Packages");
                    if (Directory.Exists(pkgs))
                    {
                        string[] dirs = Directory.GetDirectories(pkgs, "SpotifyAB.SpotifyMusic*");
                        if (dirs.Length > 0) s.IsStoreSpotify = true;
                    }
                }
                catch { }
            }

            s.SpicetifyPath = FindSpicetify();
            s.SpicetifyInstalled = !string.IsNullOrEmpty(s.SpicetifyPath);
            s.ExtensionInstalled = File.Exists(ExtensionFile);
            s.PatchActive = s.SpotifyInstalled && !File.Exists(XpuiSpa) && File.Exists(XpuiExtFile);
            s.ProxyRunning = IsProxyHealthy(18787);
            s.UpdateLocked = IsUpdateLocked();
            s.NodePath = FindNode();
            s.NodeFound = !string.IsNullOrEmpty(s.NodePath);
            return s;
        }

        public static string BuildDiagnosticText()
        {
            EnvStatus s = Inspect();
            StringBuilder sb = new StringBuilder();
            sb.AppendLine("=== LyricLume 环境诊断 ===");
            sb.AppendLine("Spotify 官网版: " + (s.SpotifyInstalled ? ("已安装 (" + s.SpotifyVersion + ")") : (s.IsStoreSpotify ? "未安装 (检测到微软商店版，不支持)" : "未安装")));
            sb.AppendLine("Spicetify: " + (s.SpicetifyInstalled ? s.SpicetifyPath : "未找到"));
            sb.AppendLine("Node.js: " + (s.NodeFound ? s.NodePath : "未找到"));
            sb.AppendLine("扩展文件 lyriclume.js: " + (s.ExtensionInstalled ? "存在" : "缺失"));
            sb.AppendLine("补丁状态: " + (s.PatchActive ? "已生效" : (File.Exists(XpuiSpa) ? "失效 (xpui.spa 已被更新还原)" : "未注入")));
            sb.AppendLine("本地代理 (127.0.0.1:18787): " + (s.ProxyRunning ? "运行中 (健康)" : (IsPortListening(18787) ? "端口 18787 被其他程序占用" : "未启动")));
            sb.AppendLine("Spotify 自动更新锁: " + (s.UpdateLocked ? "已锁定" : "未锁定"));
            return sb.ToString();
        }

        public static int RunCommand(string fileName, string arguments, Action<string> log)
        {
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = fileName;
            psi.Arguments = arguments;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;

            using (Process p = new Process())
            {
                p.StartInfo = psi;
                p.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) log(e.Data);
                };
                p.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) log(e.Data);
                };
                p.Start();
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();
                p.WaitForExit();
                return p.ExitCode;
            }
        }

        public static void KillSpotify(Action<string> log)
        {
            Process[] procs = Process.GetProcessesByName("Spotify");
            if (procs.Length > 0)
            {
                log("正在关闭运行中的 Spotify...");
                foreach (Process p in procs)
                {
                    try { p.Kill(); } catch { }
                }
                Thread.Sleep(1500);
            }
        }

        public static void StartSpotify(Action<string> log)
        {
            if (File.Exists(SpotifyExe))
            {
                log("正在启动 Spotify...");
                try
                {
                    Process.Start(new ProcessStartInfo(SpotifyExe) { UseShellExecute = true });
                }
                catch (Exception ex)
                {
                    log("启动 Spotify 失败: " + ex.Message);
                }
            }
        }

        public static void EnsureProxyStarted(Action<string> log)
        {
            if (IsProxyHealthy(18787))
            {
                log("本地代理 (127.0.0.1:18787) 健康运行中，无需重启。");
                return;
            }
            if (IsPortListening(18787))
            {
                log("[警告] 端口 18787 已被其他程序占用，可能导致歌词翻译无法工作。");
                return;
            }
            if (File.Exists(StartVbs))
            {
                log("检测到本地代理未启动，正在通过 start-hidden.vbs 拉起...");
                try
                {
                    Process.Start(new ProcessStartInfo("wscript.exe", "\"" + StartVbs + "\"") { UseShellExecute = true });
                    Thread.Sleep(2000);
                    log(IsProxyHealthy(18787) ? "本地代理启动成功 (127.0.0.1:18787)。" : "已触发自愈守护进程（随 Spotify 启动自动拉起代理）。");
                }
                catch (Exception ex)
                {
                    log("拉起代理失败: " + ex.Message);
                }
            }
            else
            {
                log("未找到 " + StartVbs + "，请先运行仓库内的 install.ps1 完成首次安装。");
            }
        }

        public static void RepairAll(Action<string> log)
        {
            log("========== 开始一键修复 LyricLume ==========");
            EnvStatus s = Inspect();
            if (!s.SpotifyInstalled)
            {
                if (s.IsStoreSpotify)
                    log("[错误] 检测到微软商店版 Spotify，Spicetify 不支持。请卸载后安装官网 .exe 版。");
                else
                    log("[错误] 未检测到 Spotify 官网版 (" + SpotifyExe + ")。");
                return;
            }
            if (!s.SpicetifyInstalled)
            {
                log("[错误] 未找到 spicetify.exe，请先运行仓库里的 install.ps1 完成首次安装。");
                return;
            }
            if (!s.ExtensionInstalled)
            {
                log("[警告] 未在 " + ExtensionFile + " 找到 lyriclume.js，请先运行 install.ps1 安装扩展。");
            }

            KillSpotify(log);

            log("正在确保 lyriclume.js 已注册到 Spicetify...");
            RunCommand(s.SpicetifyPath, "config extensions lyriclume.js", log);

            log("正在执行 spicetify backup apply（可能需要 20~40 秒，请耐心等待）...");
            int code = RunCommand(s.SpicetifyPath, "backup apply", log);
            if (code != 0)
            {
                log("backup apply 返回非零状态 (" + code + ")，尝试先更新 Spicetify 后重试...");
                RunCommand(s.SpicetifyPath, "upgrade", log);
                code = RunCommand(s.SpicetifyPath, "backup apply", log);
            }

            EnsureProxyStarted(log);

            if (Process.GetProcessesByName("Spotify").Length == 0)
            {
                StartSpotify(log);
            }

            Thread.Sleep(1000);
            EnvStatus after = Inspect();
            if (after.PatchActive)
                log("[完成] 修复成功！Spotify 窗口左下角/播放栏应已恢复 LL 按钮。");
            else
                log("[提示] 命令已执行完毕，若按钮仍未出现请在 Spotify 内按 Ctrl+Shift+R 刷新或检查上方日志。");
        }

        public static void LockUpdates(Action<string> log)
        {
            log("========== 锁定 Spotify 自动更新 ==========");
            KillSpotify(log);

            try
            {
                if (Directory.Exists(SpotifyUpdateDir))
                {
                    RunCommand("icacls.exe", "\"" + SpotifyUpdateDir + "\" /remove:d \"*S-1-1-0\"", log);
                    Directory.Delete(SpotifyUpdateDir, true);
                }
                Directory.CreateDirectory(SpotifyUpdateDir);
                int rc = RunCommand("icacls.exe", "\"" + SpotifyUpdateDir + "\" /deny \"*S-1-1-0:(OI)(CI)W\"", log);
                if (rc == 0)
                    log("[成功] 已锁死 " + SpotifyUpdateDir + " 写入权限，Spotify 将无法下载后台更新包。");
                else
                    log("[警告] icacls 返回错误码 " + rc + "，请尝试右键以管理员身份运行本工具。");
            }
            catch (Exception ex)
            {
                log("[错误] 设置更新目录权限失败: " + ex.Message);
            }

            string sp = FindSpicetify();
            if (!string.IsNullOrEmpty(sp))
            {
                log("同步尝试 spicetify spotify-updates block（新版 Spotify 若报错属正常，目录锁已生效）...");
                RunCommand(sp, "spotify-updates block", log);
            }

            StartSpotify(log);
            log("========== 锁定操作结束 ==========");
        }

        public static void UnlockUpdates(Action<string> log)
        {
            log("========== 解锁 Spotify 自动更新 ==========");
            KillSpotify(log);

            try
            {
                if (Directory.Exists(SpotifyUpdateDir))
                {
                    RunCommand("icacls.exe", "\"" + SpotifyUpdateDir + "\" /remove:d \"*S-1-1-0\"", log);
                    Directory.Delete(SpotifyUpdateDir, true);
                }
                log("[成功] 已解除 " + SpotifyUpdateDir + " 写入限制。");
            }
            catch (Exception ex)
            {
                log("[错误] 解锁目录失败: " + ex.Message);
            }

            string sp = FindSpicetify();
            if (!string.IsNullOrEmpty(sp))
            {
                RunCommand(sp, "spotify-updates unblock", log);
            }

            StartSpotify(log);
            log("[提示] 现在可以正常更新 Spotify；更新完成后，请再点一次「一键修复插件」恢复译光。");
        }
    }

    internal class MainForm : Form
    {
        private readonly Label lblSpotify = new Label();
        private readonly Label lblPatch = new Label();
        private readonly Label lblProxy = new Label();
        private readonly Label lblLock = new Label();
        private readonly TextBox txtLog = new TextBox();
        private readonly List<Button> actionButtons = new List<Button>();
        private bool isBusy = false;

        public MainForm()
        {
            Text = "译光 LyricLume · 修复与防更新助手 v1.2.0";
            Size = new Size(640, 560);
            MinimumSize = new Size(600, 500);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(18, 18, 18);
            ForeColor = Color.FromArgb(240, 240, 240);
            Font = new Font("Microsoft YaHei UI", 9.5f);

            Label title = new Label();
            title.Text = "译光 LyricLume 修复与防更新助手";
            title.Font = new Font("Microsoft YaHei UI", 14f, FontStyle.Bold);
            title.ForeColor = Color.FromArgb(30, 215, 96);
            title.Location = new Point(20, 16);
            title.AutoSize = true;
            Controls.Add(title);

            Label sub = new Label();
            sub.Text = "解决 Spotify 自动更新导致插件消失、代理未启动或界面报错问题";
            sub.ForeColor = Color.FromArgb(170, 170, 170);
            sub.Location = new Point(22, 46);
            sub.AutoSize = true;
            Controls.Add(sub);

            Panel statusCard = new Panel();
            statusCard.Location = new Point(20, 76);
            statusCard.Size = new Size(582, 108);
            statusCard.BackColor = Color.FromArgb(28, 28, 30);
            statusCard.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(statusCard);

            SetupStatusLabel(lblSpotify, statusCard, 14, 12);
            SetupStatusLabel(lblPatch, statusCard, 14, 36);
            SetupStatusLabel(lblProxy, statusCard, 14, 60);
            SetupStatusLabel(lblLock, statusCard, 14, 82);

            Button btnRepair = CreateButton("一键修复插件（更新后消失点我）", 20, 198, 285, 42, Color.FromArgb(29, 185, 84), Color.Black, true);
            btnRepair.Click += delegate { RunAsync(CoreOps.RepairAll); };

            Button btnDiag = CreateButton("重启本地代理 / 环境诊断", 317, 198, 285, 42, Color.FromArgb(46, 46, 50), Color.White, false);
            btnDiag.Click += delegate
            {
                RunAsync(delegate(Action<string> log)
                {
                    CoreOps.EnsureProxyStarted(log);
                    log(CoreOps.BuildDiagnosticText());
                });
            };

            Button btnLock = CreateButton("锁定 Spotify 自动更新（防失效）", 20, 250, 285, 38, Color.FromArgb(42, 68, 52), Color.FromArgb(220, 255, 230), false);
            btnLock.Click += delegate { RunAsync(CoreOps.LockUpdates); };

            Button btnUnlock = CreateButton("解锁 Spotify 自动更新（恢复升级）", 317, 250, 285, 38, Color.FromArgb(58, 42, 42), Color.FromArgb(255, 225, 225), false);
            btnUnlock.Click += delegate { RunAsync(CoreOps.UnlockUpdates); };

            Controls.Add(btnRepair);
            Controls.Add(btnDiag);
            Controls.Add(btnLock);
            Controls.Add(btnUnlock);

            txtLog.Location = new Point(20, 302);
            txtLog.Size = new Size(582, 200);
            txtLog.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            txtLog.Multiline = true;
            txtLog.ReadOnly = true;
            txtLog.ScrollBars = ScrollBars.Vertical;
            txtLog.BackColor = Color.FromArgb(12, 12, 14);
            txtLog.ForeColor = Color.FromArgb(215, 215, 215);
            txtLog.BorderStyle = BorderStyle.FixedSingle;
            txtLog.Font = new Font("Consolas", 9f);
            Controls.Add(txtLog);

            Shown += delegate
            {
                RefreshStatus();
                AppendLog(CoreOps.BuildDiagnosticText());
            };
        }

        private void SetupStatusLabel(Label lbl, Panel parent, int x, int y)
        {
            lbl.Location = new Point(x, y);
            lbl.AutoSize = true;
            lbl.ForeColor = Color.FromArgb(230, 230, 230);
            parent.Controls.Add(lbl);
        }

        private Button CreateButton(string text, int x, int y, int w, int h, Color bg, Color fg, bool bold)
        {
            Button b = new Button();
            b.Text = text;
            b.Location = new Point(x, y);
            b.Size = new Size(w, h);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderSize = 0;
            b.BackColor = bg;
            b.ForeColor = fg;
            b.Cursor = Cursors.Hand;
            if (bold) b.Font = new Font(Font, FontStyle.Bold);
            actionButtons.Add(b);
            return b;
        }

        private void AppendLog(string line)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action<string>(AppendLog), line);
                return;
            }
            txtLog.AppendText(line + Environment.NewLine);
        }

        private void SetButtonsEnabled(bool enabled)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action<bool>(SetButtonsEnabled), enabled);
                return;
            }
            foreach (Button b in actionButtons) b.Enabled = enabled;
        }

        private void RefreshStatus()
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action(RefreshStatus));
                return;
            }
            EnvStatus s = CoreOps.Inspect();
            lblSpotify.Text = "Spotify 客户端： " + (s.SpotifyInstalled ? ("官网版 " + s.SpotifyVersion) : (s.IsStoreSpotify ? "检测到微软商店版（不支持）" : "未检测到官网版"));
            lblSpotify.ForeColor = s.SpotifyInstalled ? Color.FromArgb(140, 240, 175) : Color.FromArgb(255, 130, 130);

            lblPatch.Text = "Spicetify 补丁： " + (s.PatchActive ? "正常生效中" : (File.Exists(CoreOps.XpuiSpa) ? "已失效（被 Spotify 更新覆盖，请点一键修复）" : "未生效"));
            lblPatch.ForeColor = s.PatchActive ? Color.FromArgb(140, 240, 175) : Color.FromArgb(255, 200, 100);

            lblProxy.Text = "本地翻译代理：   " + (s.ProxyRunning ? "健康运行中 (127.0.0.1:18787)" : (CoreOps.IsPortListening(18787) ? "端口 18787 被其他程序占用！" : "未运行（点击修复或重启代理）"));
            lblProxy.ForeColor = s.ProxyRunning ? Color.FromArgb(140, 240, 175) : Color.FromArgb(255, 200, 100);

            lblLock.Text = "自动更新防护：   " + (s.UpdateLocked ? "已锁定（不会自动冲掉补丁）" : "未锁定（Spotify 更新后会冲掉补丁）");
            lblLock.ForeColor = s.UpdateLocked ? Color.FromArgb(140, 240, 175) : Color.FromArgb(200, 200, 200);
        }

        private void RunAsync(Action<Action<string>> work)
        {
            if (isBusy) return;
            isBusy = true;
            SetButtonsEnabled(false);
            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    work(AppendLog);
                }
                catch (Exception ex)
                {
                    AppendLog("[异常] " + ex.Message);
                }
                finally
                {
                    isBusy = false;
                    SetButtonsEnabled(true);
                    RefreshStatus();
                }
            });
        }
    }
}
