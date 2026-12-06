# Préparer les cinq applications pour le Microsoft Store

## Ce que valide GitHub Actions

Le workflow [Validate Windows MSIX packages](../.github/workflows/msix-validation.yml)
télécharge les cinq archives Windows de versions déterminées, vérifie leur
SHA-256 et construit les paquets avec le SDK Windows. Chaque tâche publie un
artefact d'essai distinct, conservé sept jours, avec le MSIX et son empreinte.

| Application | Version du paquet | Icône de construction |
| --- | --- | --- |
| PDFnorris | 1.0.11.0 | `assets/pdfnorris-icone.webp` |
| TBI-Wan | 0.31.3.0 | `assets/tbi-wan-icone.webp` |
| MandaLens | 0.17.15.0 | `assets/mandalens-icone.webp` |
| Gandalfabet | 0.39.1.0 | `assets/gandalfabet-icone.webp` |
| Voxcalibur | 1.2.0.0 | `assets/voxcalibur-icone.webp` |

Les artefacts `*-dev-msix` sont **non signés et portent une identité fictive de
développement**. Ne pas les téléverser dans Partner Center et ne pas les distribuer
aux utilisateurs. La réussite du workflow ne confirme ni l'installation de
l'application, ni la persistance des données, ni la certification Microsoft.

## Reconstruire avec l'identité officielle

1. Dans [Partner Center : Applications et jeux](https://partner.microsoft.com/en-us/dashboard/apps-and-games),
   créer ou ouvrir la fiche MSIX de chaque application et réserver son nom.
2. Sur la page **Identité du produit**, relever exactement le nom d'identité du
   paquet, l'éditeur (la chaîne complète `CN=…`) et le nom affiché de l'éditeur.
   Le nom affiché de l'application dans ce script est son nom dans le tableau :
   réserver ce même nom ou, si un nom différent est retenu, adapter le manifeste.
   [Documentation Microsoft sur l'identité](https://learn.microsoft.com/en-us/windows/apps/publish/view-app-identity-details).
3. Dans un terminal PowerShell sur Windows, à la racine du dépôt, disposer de
   Python 3.12 et du SDK Windows. Télécharger l'archive correspondante depuis la
   matrice du workflow et vérifier son empreinte avant de l'utiliser. Exemple
   pour Gandalfabet avec des valeurs Partner Center à remplacer :

```powershell
python -m pip install Pillow==12.1.1
if ($LASTEXITCODE) { exit $LASTEXITCODE }

$sdk = Get-ChildItem "${env:ProgramFiles(x86)}/Windows Kits/10/bin/*/x64/makeappx.exe" |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $sdk) { throw "MakeAppx introuvable : installer le SDK Windows." }

python tools/pack_store.py Gandalfabet `
    --archive ".\Gandalfabet-0.39.1-portable-windows-x64.zip" `
    --icon "assets/gandalfabet-icone.webp" `
    --output "packages/Gandalfabet-store.msix" `
    --identity "<Nom d’identité du paquet>" `
    --publisher "<Éditeur exact : CN=…>" `
    --publisher-display-name "<Nom affiché de l’éditeur>" `
    --makeappx $sdk.FullName
if ($LASTEXITCODE) { exit $LASTEXITCODE }
```

La commande ne soumet ni ne publie rien. Microsoft signe les paquets distribués
par le Store après certification. Pour installer un paquet de test à part, utiliser
une [signature de test](https://learn.microsoft.com/en-us/windows/msix/package/sign-msix-package-guide)
sur une machine ou VM réservée aux essais. Ne pas remplacer le certificat du
poste du collège ou celui d'un utilisateur.

## Contrôles avant soumission

- Sur une machine de test Windows, vérifier le démarrage hors ligne et après
  redémarrage, la sauvegarde et la désinstallation. Tester sans droits
  administrateur au quotidien. Lancer également le kit de certification Windows.
- Gandalfabet : changer une préférence, attendre la sauvegarde d'un brouillon,
  forcer la fermeture de l'application de test, puis vérifier les deux au retour.
  Le paquet ne doit pas embarquer `portable.flag`.
- TBI-Wan : vérifier les préférences, la récupération d'une page non enregistrée
  après fermeture forcée et l'ouverture d'un Flipchart de test.
- PDFnorris : ouvrir un PDF fictif, l'annoter, enregistrer une copie et la rouvrir.
- MandaLens : tester la caméra et l'enregistrement d'une capture hors du dossier
  d'installation. Tester séparément l'OCR optionnel si la fiche le présente.
- Voxcalibur : avec un microphone de test, démarrer une dictée hors ligne, vérifier
  le chargement du modèle et la persistance des réglages.
- Compléter chaque fiche avec une description fidèle, des captures de la vraie
  application, une adresse de support, les déclarations de confidentialité et
  les réponses à la classification par âge. Vérifier les droits de distribution
  des modèles, médias, polices, noms et visuels avant de les inclure.
- Vérifier le manifeste et les champs dans la
  [liste officielle de préparation](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).
  Une fois les contrôles réussis, ouvrir **Packages** dans la bonne fiche pour
  [téléverser le paquet](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/upload-app-packages).

## Premières accroches à relire avant publication

| Application | Accroche proposée |
| --- | --- |
| PDFnorris | Annotez, modifiez et réorganisez vos PDF sous Windows. |
| TBI-Wan | Un tableau interactif hors ligne pour dessiner, annoter et réutiliser des cours Flipchart. |
| MandaLens | Projetez et améliorez l'image d'une caméra de documents. |
| Gandalfabet | Rédigez et organisez vos notes et vos cours, puis exportez-les dans un format courant. |
| Voxcalibur | Dictez vos textes sous Windows avec une transcription locale. |
