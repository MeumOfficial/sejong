using System;
using System.Drawing;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("세종대왕")]
[assembly: AssemblyDescription("세종대왕 HWPX 문서 편집기")]
[assembly: AssemblyProduct("세종대왕")]


static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    internal static bool Testing;
    internal static byte[] Read(string id) {
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(id))
        using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
    }
    internal static void Fail(Exception ex) {
        Environment.ExitCode=1;
        if(Testing) Console.Error.WriteLine(ex);
        else MessageBox.Show("세종대왕을 시작할 수 없습니다. Microsoft Edge WebView2 런타임을 확인해 주세요.\n"+ex.Message,"세종대왕");
    }
    [STAThread] static void Main(string[] args) {
        Testing=args.Length==1 && args[0]=="--self-test";
        try {
            AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
                string n=new AssemblyName(e.Name).Name;
                if(n=="Microsoft.Web.WebView2.Core" || n=="Microsoft.Web.WebView2.WinForms") return Assembly.Load(Read(n));
                return null;
            };
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Run(args);
        } catch(Exception ex){Fail(ex);}
    }
    static void Run(string[] args){ Application.Run(new Editor(args.Length==1&&!Testing?args[0]:null)); }
}
class Editor:Form {
    readonly WebView2 web=new WebView2();
    readonly string initial;
    bool modified, fullscreen, saving;int saves;
    FormWindowState oldState;
    public Editor(string arg){
        initial=arg;
        Text="세종대왕"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(1360,940); MinimumSize=new Size(730,510);
        WindowState=FormWindowState.Maximized;
        if(Program.Testing){ShowInTaskbar=false;Opacity=0;WindowState=FormWindowState.Normal;}
        web.Dock=DockStyle.Fill; Controls.Add(web);
        Load+=Start;
        FormClosing+=(s,e)=>{
            if(Program.Testing)return;
            if(saving)e.Cancel=true;
            else if(modified)e.Cancel=MessageBox.Show(this,"저장하지 않은 변경 사항이 있습니다. 저장하지 않고 닫으시겠습니까?","세종대왕",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes;
        };
    }
    async void Start(object sender,EventArgs args){
        try{
            string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SejongDaewang");
            if(!Program.Testing)LoadPrefs(home);
            string lib=Path.Combine(home,"WebView2-1.0.4443.33-x64");
            Directory.CreateDirectory(lib);
            string loader=Path.Combine(lib,"WebView2Loader.dll");
            byte[] expected=Program.Read("Loader");
            if(!File.Exists(loader)||!System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(loader),expected))
                File.WriteAllBytes(loader,expected);
            CoreWebView2Environment.SetLoaderDllFolderPath(lib);
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,Program.Testing?"TestProfile":"Profile"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsSwipeNavigationEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsBuiltInErrorPageEnabled=false;
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!="about:blank" && !e.Uri.StartsWith("data:text/html",StringComparison.OrdinalIgnoreCase))e.Cancel=true;};
            core.ContainsFullScreenElementChanged+=(s,e)=>{
                if(fullscreen==core.ContainsFullScreenElement)return;
                fullscreen=core.ContainsFullScreenElement;
                if(fullscreen){oldState=WindowState; WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;WindowState=FormWindowState.Maximized;}
                else{FormBorderStyle=FormBorderStyle.Sizable;WindowState=oldState;}
            };
            core.DocumentTitleChanged+=(s,e)=>{Text=core.DocumentTitle;modified=Text.StartsWith("* ");};
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!="about:blank")return;
                var msg=e.TryGetWebMessageAsString();
                if(msg=="drop" && e.AdditionalObjects!=null && e.AdditionalObjects.Count>0){
                    var f=e.AdditionalObjects[0] as CoreWebView2File;
                    if(f!=null){string path=f.Path;BeginInvoke((Action)(()=>Open(path)));}
                }else BeginInvoke((Action)(()=>Receive(msg)));
            };
            core.NavigationCompleted+=async (s,e)=>{
                web.Focus(); PublishPrefs();
                if(Program.Testing){await Test(core);return;}
                if(initial!=null)Open(initial);
            };
            core.NavigateToString(Encoding.UTF8.GetString(Program.Read("App")));
        }catch(Exception ex){Program.Fail(ex);Close();}
    }
    // Paths originate only from a Windows picker, a dropped file, or a launch argument.
    // A failed or canceled open must never redirect the next Ctrl+S.
    readonly List<string> recent=new List<string>();
    string theme="light", prefs;
    void LoadPrefs(string folder){
        prefs=Path.Combine(folder,"Settings-v3.txt");
        recent.Clear();
        try{
            if(!File.Exists(prefs))return;
            var lines=File.ReadAllLines(prefs);
            theme=lines.Length>0 && lines[0]=="dark"?"dark":"light";
            for(int i=1;i<lines.Length && recent.Count<10;i++)
                if(lines[i].EndsWith(".hwpx",StringComparison.OrdinalIgnoreCase)&&Path.IsPathRooted(lines[i]))recent.Add(lines[i]);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    void PublishPrefs(){
        web.CoreWebView2.PostWebMessageAsString("prefs\n"+theme+"\n"+String.Join("\n",recent.ToArray()));
    }
    void Remember(string path){
        if(!String.IsNullOrEmpty(path)){
            recent.RemoveAll(p=>String.Equals(p,path,StringComparison.OrdinalIgnoreCase));
            recent.Insert(0,path);
            if(recent.Count>10)recent.RemoveRange(10,recent.Count-10);
        }
        if(prefs!=null)try{
            File.WriteAllText(prefs,theme+"\n"+String.Join("\n",recent.ToArray()));
        }catch(IOException){}catch(UnauthorizedAccessException){}
        PublishPrefs();
    }
    string currentPath, candidate, candidateId, selfDir;
    long fileVersion, candidateVersion;
    static long VersionOf(string path){return File.GetLastWriteTimeUtc(path).Ticks;}
    void Open(string path){
        try{
            var f=new FileInfo(path);
            if(!f.Exists||!f.Extension.Equals(".hwpx",StringComparison.OrdinalIgnoreCase)||f.Length>52428800)
                throw new Exception("50 MB 이하의 HWPX 파일을 선택해 주세요.");
            candidate=f.FullName;candidateVersion=f.LastWriteTimeUtc.Ticks;
            candidateId=Guid.NewGuid().ToString("N");
            web.CoreWebView2.PostWebMessageAsString("open\n"+f.Name+"\n"+Convert.ToBase64String(File.ReadAllBytes(f.FullName))+"\n"+candidateId);
        }catch(Exception ex){if(Program.Testing)Program.Fail(ex);else MessageBox.Show(this,ex.Message,"문서 열기 오류");}
    }
    string ChoosePath(string name,bool txt){
        if(Program.Testing)return Path.Combine(selfDir,currentPath==null?"first.hwpx":"second.hwpx");
        using(var d=new SaveFileDialog{
            Title="다른 이름으로 저장",FileName=Path.GetFileName(name),RestoreDirectory=true,
            Filter=txt?"텍스트 문서 (*.txt)|*.txt":"한글 표준 문서 (*.hwpx)|*.hwpx",
            AddExtension=true,DefaultExt=txt?"txt":"hwpx",OverwritePrompt=true}){
            if(currentPath!=null)d.InitialDirectory=Path.GetDirectoryName(currentPath);
            return d.ShowDialog(this)==DialogResult.OK?d.FileName:null;
        }
    }
    static void WriteDocument(string path,byte[] data){
        string tmp=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid().ToString("N")+".tmp");
        try{
            using(var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                stream.Write(data,0,data.Length);
                stream.Flush(true);
            }
            if(File.Exists(path))File.Replace(tmp,path,null);
            else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    void Receive(string msg){
        if(Program.Testing)Console.WriteLine("Message "+msg.Split('\n')[0]);
        if(msg=="theme:dark"||msg=="theme:light"){theme=msg.Substring(6);Remember(null);return;}
        if(msg=="recent:clear"){recent.Clear();Remember(null);return;}
        if(msg.StartsWith("recent:")){
            int index;
            if(Int32.TryParse(msg.Substring(7),out index)&&index>=0&&index<recent.Count){
                string path=recent[index];
                if(!File.Exists(path)){
                    if(!Program.Testing && MessageBox.Show(this,"파일을 찾을 수 없습니다. 최근 목록에서 제외할까요?\n"+path,"최근 문서",MessageBoxButtons.YesNo)==DialogResult.Yes){recent.RemoveAt(index);Remember(null);}
                }else Open(path);
            }
            return;
        }
        if(msg=="exit"){Close();return;}
        if(msg=="minimize"){WindowState=FormWindowState.Minimized;return;}
        if(msg=="untitled"){currentPath=null;return;}
        if(msg.StartsWith("accepted\n")){
            if(candidate!=null && msg.Substring(9)==candidateId){currentPath=candidate;fileVersion=candidateVersion;Remember(currentPath);}
            else currentPath=null;
            candidate=null;return;
        }
        if(msg=="open"){
            using(var d=new OpenFileDialog{Title="불러오기",Filter="한글 표준 문서 (*.hwpx)|*.hwpx",RestoreDirectory=true}){
                if(d.ShowDialog(this)==DialogResult.OK)Open(d.FileName);
            }
            return;
        }
        if(msg=="print"){web.CoreWebView2.ShowPrintUI(CoreWebView2PrintDialogKind.System);return;}
        if(!(msg.StartsWith("save\n")||msg.StartsWith("saveAs\n"))||saving)return;
        saving=true;
        string result="cancel";
        try{
            string[] parts=msg.Split(new[]{'\n'},3);
            bool txt=parts[1].EndsWith(".txt",StringComparison.OrdinalIgnoreCase);
            bool ask=txt||parts[0]=="saveAs"||currentPath==null;
            if(!ask&&File.Exists(currentPath)&&VersionOf(currentPath)!=fileVersion){
                if(Program.Testing)throw new Exception("unexpected external change");
                var choice=MessageBox.Show(this,"다른 프로그램에서 이 파일을 수정했습니다. 현재 내용으로 덮어쓰시겠습니까?\n아니요를 선택하면 다른 이름으로 저장합니다.","외부 변경 감지",MessageBoxButtons.YesNoCancel,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button3);
                if(choice==DialogResult.Cancel)return;
                ask=choice==DialogResult.No;
            }
            var path=ask?ChoosePath(parts[1],txt):currentPath;
            if(path==null)return;
            string ext=txt?".txt":".hwpx";
            if(!Path.GetExtension(path).Equals(ext,StringComparison.OrdinalIgnoreCase))throw new Exception(ext+" 형식으로 저장해 주세요.");
            var data=Convert.FromBase64String(parts[2]);
            if(!txt&&(data.Length<4||data[0]!=80||data[1]!=75))throw new Exception("문서 형식을 확인할 수 없습니다.");
            WriteDocument(path,data);
            if(!txt){currentPath=path;fileVersion=VersionOf(path);Remember(currentPath);}
            saves++;result="saved\n"+Path.GetFileName(path);
        }catch(Exception ex){
            if(Program.Testing)Program.Fail(ex);
            else MessageBox.Show(this,"파일을 저장하지 못했습니다. 원본은 그대로입니다.\n"+ex.Message,"저장 오류");
        }
        finally{saving=false;web.CoreWebView2.PostWebMessageAsString(result);}
    }
    async Task SaveTest(CoreWebView2 c,int mods,string expected){
        int count=saves;
        await c.ExecuteScriptAsync("document.querySelector('#editor').focus();document.querySelector('#editor p').append('!');document.querySelector('#editor').dispatchEvent(new Event('input'));");
        foreach(string type in new[]{"rawKeyDown","keyUp"})
            await c.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent","{\"type\":\""+type+"\",\"key\":\"s\",\"code\":\"KeyS\",\"modifiers\":"+mods+",\"windowsVirtualKeyCode\":83}");
        for(int n=0;n<75;n++){
            await Task.Delay(40);
            if(saves>count&&currentPath==expected&&File.Exists(expected)&&!c.DocumentTitle.StartsWith("* ")){await Task.Delay(100);return;}
        }
        throw new Exception("저장 경로 테스트 실패 "+currentPath+" / "+c.DocumentTitle);
    }
    // Exercise the embedded editor without touching a user's document.
    async Task Test(CoreWebView2 c){
        try{
            await c.ExecuteScriptAsync("document.querySelector('#editor').focus();const r=document.createRange();r.selectNodeContents(document.querySelector('td'));r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r);window.testSentinel=42;window.onerror=m=>window.testError=m;window.onunhandledrejection=e=>window.testError=String(e.reason);");
            await Task.Delay(100);
            foreach(string expected in new[]{"single","extend","all"}){
                foreach(string type in new[]{"rawKeyDown","keyUp"})
                    await c.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent","{\"type\":\""+type+"\",\"key\":\"F5\",\"code\":\"F5\",\"windowsVirtualKeyCode\":116,\"nativeVirtualKeyCode\":116}");
                await Task.Delay(90);
                var mode=await c.ExecuteScriptAsync("window.testSentinel===42 && document.querySelector('#editor').dataset.selection");
                Console.WriteLine("F5 "+mode);
                if(mode!="\""+expected+"\"")throw new Exception("F5 test failed: "+mode+" / "+c.DocumentTitle);
            }
            await c.ExecuteScriptAsync("document.querySelector('#editor').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))");
            await Task.Delay(100);
            selfDir=Path.Combine(Path.GetTempPath(),"Sejong-"+Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(selfDir);
            string a=Path.Combine(selfDir,"first.hwpx"),b=Path.Combine(selfDir,"second.hwpx");
            await SaveTest(c,2,a);
            var original=File.ReadAllBytes(a);
            await SaveTest(c,2,a);
            if(System.Linq.Enumerable.SequenceEqual(original,File.ReadAllBytes(a))||Directory.GetFiles(selfDir).Length!=1)throw new Exception("Ctrl+S overwrite failed");
            Console.WriteLine("First save and Ctrl+S overwrite OK");
            await SaveTest(c,10,b);
            await SaveTest(c,2,b);
            if(Directory.GetFiles(selfDir).Length!=2)throw new Exception("SaveAs failed");
            Console.WriteLine("Save As and Ctrl+S OK");
            if(recent.Count!=2 || recent[1]!=a)throw new Exception("recent order");
            await c.ExecuteScriptAsync("document.querySelector('[data-act=파일]').click();document.querySelector('[data-act=recent]').click();");
            var count=await c.ExecuteScriptAsync("document.querySelectorAll('.recentFile').length");
            if(count!="2")throw new Exception("recent menu count "+count);
            await c.ExecuteScriptAsync("document.querySelectorAll('.recentFile')[1].click();");
            await Task.Delay(400);
            for(int i=0;i<50&&currentPath!=a;i++)await Task.Delay(50);
            if(currentPath!=a)throw new Exception("open path failed "+currentPath+" "+await c.ExecuteScriptAsync("JSON.stringify([document.title,document.querySelector('dialog').open,document.querySelector('#toast').textContent,window.testError])"));
            await SaveTest(c,2,a);
            Console.WriteLine("Open file and Ctrl+S OK");
            if(recent.Count!=2 || recent[0]!=a)throw new Exception("recent duplicate");
            LoadPrefs(selfDir);
            await c.ExecuteScriptAsync("document.querySelector('[data-act=settings]').click();document.querySelector('[data-act=dark]').click();");
            await Task.Delay(180);
            if(theme!="dark")throw new Exception("dark theme UI");
            Remember(b);Remember(a);theme="light";LoadPrefs(selfDir);
            if(theme!="dark"||recent.Count!=2||recent[0]!=a)throw new Exception("Preference persistence");
            Receive("recent:clear");LoadPrefs(selfDir);
            if(recent.Count!=0||!File.Exists(a))throw new Exception("clear list");
            Console.WriteLine("Recent files, theme and clear list OK");
            File.Delete(prefs);
            File.Delete(a);File.Delete(b);Directory.Delete(selfDir);
            Console.WriteLine("WebView2 executable OK");
        }catch(Exception ex){Program.Fail(ex);}
        Close();
    }
}
