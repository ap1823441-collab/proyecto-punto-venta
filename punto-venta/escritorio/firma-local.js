// Las Mac con chip Apple exigen al menos una firma local para abrir la app.
const{execFileSync}=require("child_process"),path=require("path");
module.exports=async c=>{if(c.electronPlatformName!=="darwin")return;execFileSync("codesign",["--force","--deep","--sign","-",path.join(c.appOutDir,c.packager.appInfo.productFilename+".app")],{stdio:"inherit"})};
