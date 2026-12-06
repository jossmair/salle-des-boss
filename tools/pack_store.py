import argparse
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from PIL import Image, ImageOps

APPS = {
    "PDFnorris": ("1.0.11.0", "Modifier et organiser des PDF."),
    "TBI-Wan": ("0.31.3.0", "Tableau interactif compatible Flipchart."),
    "MandaLens": ("0.17.15.0", "Visualiseur de documents avec amélioration d’image."),
    "Gandalfabet": ("0.39.1.0", "Organiser ses notes et rédiger ses cours."),
    "Voxcalibur": ("1.2.0.0", "Dictée vocale Windows avec transcription locale."),
}
SDK = Path("C:/Program Files (x86)/Windows Kits/10/bin/10.0.26100.0/x64/makeappx.exe")
FOUNDATION = "http://schemas.microsoft.com/appx/manifest/foundation/windows10"
UAP = "http://schemas.microsoft.com/appx/manifest/uap/windows10"
RESCAP = "http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"

def pack(args):
    version, description = APPS[args.app]
    with tempfile.TemporaryDirectory(prefix="vitrine-msix-") as directory:
        stage = Path(directory)
        with zipfile.ZipFile(args.archive) as source:
            files = [entry for entry in source.infolist() if not entry.is_dir()]
            names = [PurePosixPath(entry.filename) for entry in files]
            roots = {name.parts[0] for name in names}
            strip_root = len(roots) == 1 and all(len(name.parts) > 1 for name in names)
            targets = set()
            executables = []
            for entry, name in zip(files, names):
                if name.is_absolute() or ".." in name.parts or ":" in entry.filename or chr(92) in entry.filename:
                    raise ValueError(f"Chemin ZIP invalide {entry.filename}")
                relative = Path("App", *name.parts[int(strip_root):])
                key = str(relative).casefold()
                if key in targets:
                    raise ValueError(f"Chemin ZIP en double {relative}")
                targets.add(key)
                path = stage / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                with source.open(entry) as data, path.open("xb") as output:
                    shutil.copyfileobj(data, output)
                if relative.name.casefold() == (args.app + ".exe").casefold():
                    executables.append(relative)
        if len(executables) != 1:
            raise ValueError(f"Exécutable attendu introuvable ou ambigu {executables}")
        portable_marker = None
        if args.app == "Gandalfabet":
            # The Store build must use the installed app's writable user data folder.
            portable_marker = executables[0].with_name("portable.flag")
            (stage / portable_marker).unlink(missing_ok=True)
        (stage / "StoreAssets").mkdir()
        with Image.open(args.icon) as image:
            for size in (44, 50, 150):
                logo = ImageOps.pad(image.convert("RGBA"), (size, size), color=(0, 0, 0, 0))
                logo.save(stage / "StoreAssets" / f"Logo{size}.png")

        manifest = ET.fromstring(f'''<Package xmlns="{FOUNDATION}" xmlns:uap="{UAP}" xmlns:rescap="{RESCAP}" IgnorableNamespaces="uap rescap">
          <Identity Name="" Publisher="" Version="" ProcessorArchitecture="x64"/>
          <Properties><DisplayName/><PublisherDisplayName/><Description/><Logo>StoreAssets\\Logo50.png</Logo></Properties>
          <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
          <Resources><Resource Language="fr-FR"/></Resources>
          <Applications><Application Id="App" Executable="" EntryPoint="Windows.FullTrustApplication">
            <uap:VisualElements DisplayName="" Description="" BackgroundColor="transparent" Square150x150Logo="StoreAssets\\Logo150.png" Square44x44Logo="StoreAssets\\Logo44.png"/>
          </Application></Applications>
          <Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities>
        </Package>''')
        ns = {"m": FOUNDATION, "uap": UAP}
        for prefix, uri in [("", FOUNDATION), ("uap", UAP), ("rescap", RESCAP)]:
            ET.register_namespace(prefix, uri)
        identity = manifest.find("m:Identity", ns)
        identity.attrib.update(Name=args.identity, Publisher=args.publisher, Version=version)
        for tag, text in [("DisplayName", args.app), ("PublisherDisplayName", args.publisher_display_name), ("Description", description)]:
            manifest.find("m:Properties/m:" + tag, ns).text = text
        application = manifest.find("m:Applications/m:Application", ns)
        application.set("Executable", str(executables[0]))
        application.find("uap:VisualElements", ns).attrib.update(DisplayName=args.app, Description=description)
        ET.ElementTree(manifest).write(stage / "AppxManifest.xml", encoding="utf-8", xml_declaration=True)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([args.makeappx, "pack", "/d", stage, "/p", args.output, "/h", "SHA256", "/no"], check=True)
        with zipfile.ZipFile(args.output) as result:
            entries = {entry.replace(chr(92), "/").casefold() for entry in result.namelist()}
            if executables[0].as_posix().casefold() not in entries:
                raise ValueError(f"Exécutable absent du MSIX : {executables[0]}")
            if portable_marker is not None and portable_marker.as_posix().casefold() in entries:
                raise ValueError("Le MSIX de Gandalfabet contient encore portable.flag.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("app", choices=APPS)
    for name in ("archive", "icon", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    for name in ("identity", "publisher", "publisher-display-name"):
        parser.add_argument("--" + name, required=True)
    parser.add_argument("--makeappx", type=Path, default=SDK)
    pack(parser.parse_args())

