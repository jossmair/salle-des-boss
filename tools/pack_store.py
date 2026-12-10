import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from PIL import Image, ImageOps

APPS = {
    "PDFnorris": ("1.0.13.0", "Modifier et organiser des PDF."),
    "TBI-Wan": ("0.31.3.0", "Tableau interactif compatible Flipchart."),
    "MandaLens": ("0.17.15.0", "Visualiseur de documents avec amélioration d’image."),
    "Gandalfabet": ("0.39.1.0", "Organiser ses notes et rédiger ses cours."),
    "Voxcalibur": ("1.2.0.0", "Dictée vocale Windows avec transcription locale."),
}
SDK = Path("C:/Program Files (x86)/Windows Kits/10/bin/10.0.26100.0/x64/makeappx.exe")
FOUNDATION = "http://schemas.microsoft.com/appx/manifest/foundation/windows10"
UAP = "http://schemas.microsoft.com/appx/manifest/uap/windows10"
UAP3 = "http://schemas.microsoft.com/appx/manifest/uap/windows10/3"
DESKTOP2 = "http://schemas.microsoft.com/appx/manifest/desktop/windows10/2"
RESCAP = "http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"

INSEI_COLLECTION = "INSEI-non-commercial"

def is_insei_path(path):
    return INSEI_COLLECTION.casefold() in (part.casefold() for part in path.parts[:-1])

def update_gandalfabet_store_metadata(directory):
    """Match the Store payload without changing the source ZIP or legal notices."""
    manifest_path = directory / "package-manifest.json"
    changed = {}
    replacements = {
        "LIRE-MOI.txt": (
            "GANDALFABET — LA MAGIE DES MOTS\n"
            "Édition Microsoft Store pour Windows x64.\n\n"
            "Ouvrez Gandalfabet dans le menu Démarrer. Les préférences et la "
            "récupération sont conservées dans le profil Windows.\n"
            "Vous pouvez ouvrir vos documents .ecr et .odt, enregistrer en ODT "
            "et exporter en PDF et DOCX.\n\n"
            "La banque INSEI non commerciale n’est pas incluse. "
            "Consultez LICENCES.txt pour les crédits et conditions des ressources incluses.\n"
        ),
        "INSTALLATION-LICENCES.txt": (
            "GANDALFABET — ÉDITION MICROSOFT STORE\n\n"
            "La banque INSEI non commerciale n’est pas incluse. Consultez LICENCES.txt "
            "pour les crédits et conditions. L’outil Syllabes est sous GPL version 3 "
            "ou ultérieure ; ses sources sont fournies dans tools/Syllabes-source.\n"
        ),
    }
    for name, content in replacements.items():
        path = directory / name
        if path.is_file():
            path.write_text(content, encoding="utf-8-sig", newline="\n")
            changed[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
        manifest["collections"] = [
            name for name in manifest["collections"] if name.casefold() != INSEI_COLLECTION.casefold()
        ]
        manifest["files"] = {
            name: changed.get(name, digest)
            for name, digest in manifest["files"].items()
            if name.casefold() != "portable.flag" and not is_insei_path(PurePosixPath(name))
        }
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def pack(args):
    store = getattr(args, "store", False)
    if store and args.publisher.casefold() == "cn=ergonatusdevelopment":
        raise ValueError("Le mode Store exige l’éditeur exact de Partner Center.")
    exclude_insei = store and args.app == "Gandalfabet"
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
                if exclude_insei and is_insei_path(relative):
                    continue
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
            if exclude_insei:
                update_gandalfabet_store_metadata(stage / executables[0].parent)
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
        if args.app == "PDFnorris":
            resources = manifest.find("m:Resources", ns)
            for locale in ("en-US", "es-ES", "it-IT", "de-DE"):
                ET.SubElement(resources, f"{{{FOUNDATION}}}Resource", Language=locale)
            for prefix, uri in [("uap3", UAP3), ("desktop2", DESKTOP2)]:
                ET.register_namespace(prefix, uri)
            manifest.set("IgnorableNamespaces", "uap uap3 desktop2 rescap")
            extensions = ET.SubElement(application, f"{{{FOUNDATION}}}Extensions")
            extension = ET.SubElement(extensions, f"{{{UAP}}}Extension", Category="windows.fileTypeAssociation")
            association = ET.SubElement(extension, f"{{{UAP3}}}FileTypeAssociation", {
                "Name": "pdf",
                "Parameters": '"%1"',
                "MultiSelectModel": "Single",
                f"{{{DESKTOP2}}}AllowSilentDefaultTakeOver": "true",
            })
            supported = ET.SubElement(association, f"{{{UAP}}}SupportedFileTypes")
            ET.SubElement(supported, f"{{{UAP}}}FileType").text = ".pdf"
        ET.ElementTree(manifest).write(stage / "AppxManifest.xml", encoding="utf-8", xml_declaration=True)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([args.makeappx, "pack", "/d", stage, "/p", args.output, "/h", "SHA256", "/no"], check=True)
        with zipfile.ZipFile(args.output) as result:
            entries = {entry.replace(chr(92), "/").casefold() for entry in result.namelist()}
            if executables[0].as_posix().casefold() not in entries:
                raise ValueError(f"Exécutable absent du MSIX : {executables[0]}")
            if args.app == "PDFnorris":
                packaged_manifest = ET.fromstring(result.read("AppxManifest.xml"))
                ext_path = "m:Applications/m:Application/m:Extensions/uap:Extension"
                associations = packaged_manifest.findall(
                    ext_path + '[@Category="windows.fileTypeAssociation"]/uap3:FileTypeAssociation',
                    {**ns, "uap3": UAP3},
                )
                if len(associations) != 1 or associations[0].findtext(
                    "uap:SupportedFileTypes/uap:FileType", namespaces=ns
                ) != ".pdf" or associations[0].get("Parameters") != '"%1"' or associations[0].get(
                    f"{{{DESKTOP2}}}AllowSilentDefaultTakeOver"
                ) != "true":
                    raise ValueError("Association PDF manquante ou invalide dans le MSIX final.")
            if portable_marker is not None and portable_marker.as_posix().casefold() in entries:
                raise ValueError("Le MSIX de Gandalfabet contient encore portable.flag.")
            if exclude_insei and any(is_insei_path(PurePosixPath(entry)) for entry in entries):
                raise ValueError("Le MSIX Store de Gandalfabet contient encore la banque INSEI.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("app", choices=APPS)
    for name in ("archive", "icon", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    for name in ("identity", "publisher", "publisher-display-name"):
        parser.add_argument("--" + name, required=True)
    parser.add_argument("--store", action="store_true", help="Préparer le paquet avec l’identité de Partner Center")
    parser.add_argument("--makeappx", type=Path, default=SDK)
    pack(parser.parse_args())
