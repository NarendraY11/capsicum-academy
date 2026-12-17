'use strict';
// Public presentation only. Does not change route, account or storage authority.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function one(s,a,b){assert.equal(s.split(a).length,2,'Settings polish anchor drift: '+a.slice(0,100));return s.replace(a,()=>b)}
module.exports=function installSettings(out){
  const edit=(name,fn)=>{const p=path.join(out,name);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))};
  fs.copyFileSync(path.join(__dirname,'ux-settings-polish.js'),path.join(out,'v5/ux/settings-polish.js'));
  fs.appendFileSync(path.join(out,'v5/ux/ux-c2.css'),'\n'+fs.readFileSync(path.join(__dirname,'ux-settings-polish.css'),'utf8'));
  edit('index.html',s=>one(s,'<script src="./v5/shell.js"></script>','<script src="./v5/ux/settings-polish.js"></script><script src="./v5/shell.js"></script>'));
  edit('v5/shell.js',s=>{
    s=one(s,'window.CAP56Next.mountSettings(document,ux57Context(),ux57Prefs);syncNav();',
      'window.CAP56Next.mountSettings(document,ux57Context(),ux57Prefs);window.CAP_SETTINGS_POLISH.renderSettings();syncNav();');
    s=one(s,"toggle.title=toggle.getAttribute('aria-label');\n    }\n  }",
      "toggle.title=toggle.getAttribute('aria-label');\n    }\n    window.CAP_SETTINGS_POLISH.refresh(page);\n  }");
    s=one(s,'el("cap518prefStatus").textContent="Appearance applied for this session only."',
      'el("cap518prefStatus").textContent=L.t("Theme or text size changed in this tab.","इस टैब में थीम या पाठ का आकार बदल गया है।")');
    return s;
  });
  edit('v5/ux/workbenches.js',s=>{
    s=one(s,"status.textContent='Session preference applied.'","status.textContent=window.CAP_LOCALE.t('Reading width or motion changed in this tab.','इस टैब में पठन की चौड़ाई या गति बदल गई है।')");
    return one(s,"status.textContent='Additional session preferences reset.'","status.textContent=window.CAP_LOCALE.t('Reading width and motion were reset.','पठन की चौड़ाई और गति रीसेट हो गई है।')");
  });
};
