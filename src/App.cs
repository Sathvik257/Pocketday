using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Drawing;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program {
    internal static bool Test;
    internal static string Home;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window,int cmd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    internal static byte[] Resource(string name) {
        using (Stream s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using (MemoryStream ms=new MemoryStream()) {s.CopyTo(ms);return ms.ToArray();}
    }
    internal static void Fail(Exception ex){
        Environment.ExitCode=1;
        if (Test) File.WriteAllText(Path.Combine(Home,"error.log"),ex.ToString());
        else MessageBox.Show("Pocketday could not start. Check Microsoft Edge WebView2 Runtime and local storage.\n\n"+ex.Message,"Pocketday",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
    [STAThread] static void Main(string[] args) {
        Test=args.Length==1 && args[0]=="--self-test";
        Home=Test?Path.Combine(Path.GetTempPath(),"PocketdayTest-"+Guid.NewGuid().ToString("N")):
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Pocketday");
        bool first;
        using (var mutex=new Mutex(true,Test?null:@"Local\Pocketday.Desktop.1",out first)){
            if(!first){
                foreach (var p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName)){
                    var handle=p.MainWindowHandle;
                    if(handle!=IntPtr.Zero && p.MainWindowTitle=="Pocketday"){
                        if(IsIconic(handle))ShowWindow(handle,9);
                        SetForegroundWindow(handle);
                        break;
                    }
                }
                return;
            }
            try{
                Directory.CreateDirectory(Home);
                string folder=Path.Combine(Home,"Runtime-1.0.2903.40");
                Directory.CreateDirectory(folder);
                string loader=Path.Combine(folder,"WebView2Loader.dll");
                File.WriteAllBytes(loader,Resource("WebView2Loader.dll"));
                File.WriteAllBytes(Path.Combine(Home,"Notices.txt"),Resource("Notices.txt"));
                AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
                    var name=new AssemblyName(e.Name).Name;
                    if(name=="Microsoft.Web.WebView2.Core" || name=="Microsoft.Web.WebView2.WinForms")
                        return Assembly.Load(Resource(name+".dll"));
                    return null;
                };
                SetProcessDPIAware();
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                RunApp(folder);
            } catch(Exception ex){Fail(ex);}
        }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void RunApp(string folder) {
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
        Application.Run(new PocketWindow());
    }
}

[ComVisible(true),ClassInterface(ClassInterfaceType.AutoDual)]
public class Ledger {
    readonly string file=Path.Combine(Program.Home,"ledger.json");
    readonly string previous=Path.Combine(Program.Home,"ledger.bak");
    readonly Action compact;
    readonly Func<bool,bool> shortcut;
    readonly Func<bool> enabled;
    readonly Action<bool> auth;
    internal Ledger(Action action,Func<bool,bool> toggle,Func<bool> status,Action<bool> authAction){compact=action;shortcut=toggle;enabled=status;auth=authAction;}
    public void Auth(bool logout){auth(logout);}
    public void Compact(){compact();}
    public bool ShortcutEnabled(){return enabled();}
    public bool Shortcut(bool value){return shortcut(value);}
    public string Read(){
        if(!File.Exists(file)&&!File.Exists(previous))return "";
        string content=File.ReadAllText(file,Encoding.UTF8);
        if(content.Length==0)throw new InvalidDataException();
        return content;
    }
    public string Previous(){return File.Exists(previous)?File.ReadAllText(previous,Encoding.UTF8):"";}
    public void Write(string value){
        if(string.IsNullOrWhiteSpace(value))throw new InvalidDataException();
        var temp=file+".tmp";
        var bytes=new UTF8Encoding(false).GetBytes(value);
        using(var stream=new FileStream(temp,FileMode.Create,FileAccess.Write,FileShare.None)){
            stream.Write(bytes,0,bytes.Length);stream.Flush(true);
        }
        if(File.Exists(file))File.Replace(temp,file,previous);
        else File.Move(temp,file);
    }
}

internal class PocketWindow:Form {
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint modifiers,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    bool active;
    readonly string pref=Path.Combine(Program.Home,"shortcut.txt");
    bool Shortcut(bool value){
        if(value==active)return true;
        if(value && !RegisterHotKey(Handle,1,0x4003,0x45))return false;
        try{File.WriteAllText(pref,value?"on":"off");}
        catch{if(value)UnregisterHotKey(Handle,1);return false;}
        if(!value)UnregisterHotKey(Handle,1);
        active=value;
        return true;
    }
    protected override void WndProc(ref Message msg){
        if(msg.Msg==0x0312 && msg.WParam.ToInt32()==1 && active){
            if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
            if(ClientSize.Width>=Px(740))ResizeApp();
            TopMost=true;
            Activate();web.Focus();
            web.CoreWebView2.PostWebMessageAsString("quick");
            return;
        }
        base.WndProc(ref msg);
    }
    readonly WebView2 web=new WebView2();
    readonly Ledger ledger;
    float scale;
    Rectangle wide;
    bool wasMaximized;
    int Px(int value){return (int)Math.Round(value*scale);}
    public PocketWindow() {
        Text="Pocketday";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        using(var g=CreateGraphics())scale=g.DpiX/96f;
        var area=Screen.PrimaryScreen.WorkingArea;
        MinimumSize=new Size(Px(366),Px(512));
        Size=new Size(Math.Min(Px(1210),area.Width-24),Math.Min(Px(958),area.Height-18));
        if(area.Height<Px(850)||area.Width<Px(1060))WindowState=FormWindowState.Maximized;
        if(Program.Test){ShowInTaskbar=false;Opacity=0;}
        ledger=new Ledger(()=>BeginInvoke(new Action(ResizeApp)),Shortcut,()=>active,
            logout=>BeginInvoke(new Action(()=>Authenticate(logout))));
        FormClosed+=(s,e)=>{if(active)UnregisterHotKey(Handle,1);};
        web.Dock=DockStyle.Fill;
        Controls.Add(web);
        Shown+=Initialize;
    }
    void ResizeApp(){
        if(ClientSize.Width>=Px(740)){
            wasMaximized=WindowState==FormWindowState.Maximized;
            WindowState=FormWindowState.Normal;
            wide=Bounds;
            var area=Screen.FromControl(this).WorkingArea;
            Bounds=new Rectangle(area.Right-Px(446),area.Top+10,Px(428),Math.Min(area.Height-20,Px(890)));
            TopMost=true;
        } else {
            TopMost=false;
            if(!wide.IsEmpty)Bounds=wide;
            if(wasMaximized||wide.IsEmpty)WindowState=FormWindowState.Maximized;
        }
    }
    const string SiteOrigin="https://pocketday-log-k7v4.harikaus98.chatgpt.site";
    const string Shell=SiteOrigin+"/desktop-shell";
    CoreWebView2Environment environment;
    // Sign-in pages run in a second view without access to the native ledger.
    void Authenticate(bool logout){
        using(var popup=new Form())
        using(var login=new WebView2()){
            popup.Text=logout?"Sign out of Pocketday":"Sign in to Pocketday";
            popup.StartPosition=FormStartPosition.CenterParent;
            popup.Size=new Size(Math.Min(Px(540),Screen.FromControl(this).WorkingArea.Width),
                                Math.Min(Px(760),Screen.FromControl(this).WorkingArea.Height));
            login.Dock=DockStyle.Fill;
            popup.Controls.Add(login);
            popup.Shown+=async (sender,args)=>{
              try{
                await login.EnsureCoreWebView2Async(environment);
                var auth=login.CoreWebView2;
                auth.Settings.AreHostObjectsAllowed=false;
                auth.NewWindowRequested+=(s,e)=>e.Handled=true;
                auth.NavigationStarting+=(s,e)=>{
                    if(e.Uri==SiteOrigin+"/desktop-finish"||e.Uri==SiteOrigin+"/"){
                        e.Cancel=true;
                        popup.BeginInvoke(new Action(popup.Close));
                    }else if(!e.Uri.StartsWith("https://",StringComparison.OrdinalIgnoreCase))e.Cancel=true;
                };
                auth.Navigate(SiteOrigin+(logout?"/signout-with-chatgpt":"/signin-with-chatgpt")+"?return_to=%2Fdesktop-finish");
              }catch(Exception){if(!popup.IsDisposed){MessageBox.Show("Could not open sign-in. Check your connection and try again.","Pocketday");popup.Close();}}
            };
            popup.ShowDialog(this);
            if(!IsDisposed)web.CoreWebView2.Navigate(Shell);
        }
    }
    async void Initialize(object sender,EventArgs args){
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Home,"Browser"));
            environment=env;
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.AllowExternalDrop=false;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!=Shell)e.Cancel=true;};
            string page=Encoding.UTF8.GetString(Program.Resource("index.html"))
                .Replace("<title>","<meta name='pocketday-sync' content='1'><title>")
                .Replace("img-src data:;","connect-src 'self'; img-src data:;");
            core.AddWebResourceRequestedFilter(SiteOrigin+"/*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                if(e.Request.Uri==Shell){
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes(page)),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                }else if(Program.Test){
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes("{}")),401,"Unauthorized","Content-Type: application/json");
                }
            };
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.AddHostObjectToScript("ledger",ledger);
            core.DownloadStarting+=ChooseFile;
            if(File.Exists(pref)&&File.ReadAllText(pref)=="on")Shortcut(true);
            if(Program.Test)core.NavigationCompleted+=TestPage;
            core.Navigate(Shell);
            web.Focus();
        }catch(Exception ex){Program.Fail(ex);Close();}
    }
    void ChooseFile(object sender,CoreWebView2DownloadStartingEventArgs e){
        if(Program.Test){
            e.ResultFilePath=Path.Combine(Program.Home,"test.json");
            e.Handled=true;
            return;
        }
        var hold=e.GetDeferral();
        BeginInvoke(new Action(()=>{
            try{
                using(var d=new SaveFileDialog()){
                    d.FileName=Path.GetFileName(e.ResultFilePath);
                    d.Filter=d.FileName.EndsWith(".csv")?"CSV spreadsheet|*.csv":"Pocketday backup|*.json";
                    d.RestoreDirectory=true;
                    e.Handled=true;
                    if(d.ShowDialog(this)==DialogResult.OK)e.ResultFilePath=d.FileName;
                    else e.Cancel=true;
                }
            } finally{hold.Complete();}
        }));
    }
    int pass;
    async void TestPage(object s,CoreWebView2NavigationCompletedEventArgs e){
        try{
            if(!e.IsSuccess)throw new Exception("Navigation failed "+e.WebErrorStatus);
            await Task.Delay(450);
            if(pass==0){
                string text=await web.ExecuteScriptAsync("document.body.innerText");
                if(!text.Contains("New entry"))throw new Exception(text);
                await web.ExecuteScriptAsync("document.querySelector('.keys button').click()");
                await Task.Delay(80);
                await web.ExecuteScriptAsync("document.querySelector('.save-row button').click()");
                await Task.Delay(350);
                if(!ledger.Read().Contains("\"amount\":100"))throw new Exception("Native persistence failed "+await web.ExecuteScriptAsync("document.body.innerText"));
                pass++;
                web.CoreWebView2.Navigate(Shell);
            }else{
                var text=await web.ExecuteScriptAsync("document.querySelector('.recent').innerText");
                if(!text.Contains("Food")||!text.Contains("1.00"))throw new Exception("Reopen failed "+text);
                await web.ExecuteScriptAsync("document.querySelector('.tools button:last-child').click()");
                await Task.Delay(150);
                await web.ExecuteScriptAsync("document.querySelector('.list button:nth-child(3)').click()");
                string backup=Path.Combine(Program.Home,"test.json");
                for(int i=0;i<25 && !File.Exists(backup);i++)await Task.Delay(100);
                await Task.Delay(120);
                if(!File.Exists(backup)||!File.ReadAllText(backup).Contains("\"Food\""))throw new Exception("Backup export failed");
                await web.ExecuteScriptAsync("document.querySelector('dialog .icon').click()");
                await Task.Delay(80);
                await web.ExecuteScriptAsync("document.querySelector('.tools button[title=\"Quick entry window\"]').click()");
                await Task.Delay(300);
                if(!TopMost)throw new Exception("Compact mode not activated.");
                ledger.Write(ledger.Read());
                if(!File.Exists(Path.Combine(Program.Home,"ledger.bak")))throw new Exception("Previous version not kept");
                Close();
            }
        }catch(Exception ex){Program.Fail(ex);Close();}
    }
}
