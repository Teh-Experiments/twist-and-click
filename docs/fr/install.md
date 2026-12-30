# Installer et mettre à jour Twist and Click

Ce guide s'adresse à la personne qui installe Twist and Click pour une école.
Pas besoin de savoir programmer ni d'utiliser une ligne de commande : tout se
passe dans le panneau de votre hébergement et dans le navigateur. Comptez
environ 30 minutes.

Les noms des menus varient un peu d'un hébergeur à l'autre (cPanel, Plesk,
Hostinger, IONOS, SiteGround…). Ce guide utilise ceux de cPanel, le plus
courant, avec le nom anglais entre parenthèses, car beaucoup de panneaux
restent en anglais ; les autres panneaux ont des noms proches.

## Ce qu'il vous faut

- **Un hébergement avec PHP et MySQL.** Presque toutes les offres
  d'hébergement web les incluent. Il faut PHP 8.3 ou plus récent, et MySQL 8 ou
  MariaDB 10.6 ou plus récent.
- **Une adresse pour l'application** : son propre sous-domaine, par exemple
  `cours.monecole.com`, ou un sous-dossier du site de l'école, par exemple
  `monecole.com/cours`. Les deux fonctionnent ; l'application trouve seule son
  dossier. Un sous-domaine est plus sûr : dans un sous-dossier, l'application
  partage avec le reste du site les protections du navigateur, et une faille
  dans une vieille extension WordPress, par exemple, pourrait atteindre
  l'application avec les droits d'un responsable connecté.
- **Le fichier `twist-and-click-x.y.z.zip`** de la version que vous installez.
- **Un compte e-mail** de l'école (par exemple `cours@monecole.com`) pour
  envoyer les invitations aux élèves. Vous pouvez le configurer à la fin.

## 1. Choisir la version de PHP

Dans le panneau de votre hébergement, cherchez **Sélectionner une version de
PHP** (Select PHP Version) ou **MultiPHP Manager** (dans Plesk : **Paramètres
PHP**). Choisissez **8.3** ou plus récent pour votre domaine et enregistrez.
Si le panneau y montre les extensions de PHP, activez **zip** et **sodium** :
l'application n'a besoin de la première que pour ajouter un habillage depuis un
fichier ZIP, et de la seconde que pour vous prévenir qu'une nouvelle version est
sortie.

## 2. Créer l'adresse de l'application

Dans **Domaines** (Domains) ou **Sous-domaines** (Subdomains), créez le
sous-domaine (par exemple `cours`). Le panneau propose un dossier pour lui, par
exemple `public_html/cours.monecole.com`. Notez le nom de ce dossier :
l'application ira là.

**Vous préférez un sous-dossier ?** Seulement si le reste du site est tenu à
jour (voir plus haut). Passez le sous-domaine : créez le dossier (par exemple
`cours`) dans celui du site de l'école, en général `public_html/cours`, et
envoyez-y l'application. L'adresse est alors `monecole.com/cours`.

Activez aussi le certificat de sécurité (HTTPS). Dans cPanel, il se trouve en
général dans **État SSL/TLS** (SSL/TLS Status) ou **Let's Encrypt**, et il
s'active souvent tout seul en quelques minutes. Attendez qu'il soit actif avant
de lancer l'assistant : en simple `http://`, les mots de passe que vous y
saisissez circuleraient sans protection, et l'assistant vous le signale.

## 3. Créer la base de données

Dans **Bases de données MySQL** (MySQL Databases), ou avec l'**Assistant de
bases de données MySQL** (MySQL Database Wizard) :

1. Créez une base de données, par exemple `danse`.
2. Créez un utilisateur avec un long mot de passe. Utilisez le générateur de
   mots de passe du panneau.
3. Ajoutez l'utilisateur à la base de données avec **TOUS LES PRIVILÈGES** (ALL
   PRIVILEGES).

Notez ces quatre informations exactement comme le panneau les affiche :

| Information | Exemple | Remarque |
| --- | --- | --- |
| Serveur | `localhost` | Presque toujours `localhost`. Certains hébergeurs en donnent un autre, comme `mysql.monecole.com`. |
| Nom de la base de données | `compte_danse` | Beaucoup de panneaux mettent le nom de votre compte devant. Copiez le nom complet. |
| Utilisateur | `compte_danse` | Avec le préfixe, lui aussi. |
| Mot de passe | | Celui que vous avez généré. |

## 4. Envoyer les fichiers

1. Dans le panneau, ouvrez le **Gestionnaire de fichiers** (File Manager) et
   allez dans le dossier de l'étape 2.
2. Cliquez sur **Charger** (Upload) et envoyez `twist-and-click-x.y.z.zip`.
3. Sélectionnez le zip, cliquez sur **Extraire** (Extract) et extrayez-le dans
   ce même dossier.
4. Supprimez le zip ; il ne sert plus.

Le dossier doit maintenant contenir, entre autres, `index.html`, un dossier
`api`, un dossier `guides` et un fichier `.htaccess`. Les fichiers qui
commencent par un point sont masqués : dans les **Paramètres** (Settings) du
gestionnaire de fichiers, cochez **Afficher les fichiers masqués** (Show Hidden
Files) pour les voir.

> Si vous préférez un programme FTP comme FileZilla, décompressez le fichier sur
> votre ordinateur et envoyez tout son contenu, fichiers `.htaccess` compris.

## 5. Lancer l'assistant d'installation

Ouvrez votre adresse dans un navigateur, par exemple
`https://cours.monecole.com`. L'assistant d'installation s'ouvre :

1. **Vérifier le serveur.** Toutes les lignes doivent être vertes. Si l'une est
   rouge, consultez les [Problèmes courants](#problemes-courants), corrigez et
   cliquez sur **Vérifier à nouveau**.

   L'assistant demande ensuite un **code d'installation**, pour que seule une
   personne ayant accès à votre hébergement puisse installer l'application.
   Dans le gestionnaire de fichiers, ouvrez le dossier `api/storage/app`, puis
   le fichier dont le nom commence par `install-code` (avec **Afficher** ou
   **Modifier**, View ou Edit), copiez le code sur la ligne
   en dessous de celle qui dit « setup code » et collez-le dans l'assistant. Le
   fichier a un nom aléatoire et ne montre rien si quelqu'un ouvre son adresse
   dans un navigateur ; il est supprimé une fois l'application installée.
2. **Base de données.** Saisissez les quatre informations de l'étape 3. Le port
   est `3306`, sauf indication contraire de votre hébergeur. **Suivant** teste
   la connexion : si quelque chose ne va pas, il dit quelle information
   vérifier.
3. **École et premier responsable.** Le nom de l'école, son fuseau horaire et sa
   langue, puis votre nom de responsable, votre e-mail et votre mot de passe.
   Les mots de passe de l'application ont au moins 8 caractères, avec des
   minuscules et des majuscules, un chiffre et un symbole ; le formulaire coche
   chaque règle pendant que vous écrivez. Pour trouver votre fuseau horaire,
   écrivez une partie du nom d'une ville.

   Si la page est rechargée en cours de route, l'assistant garde ce que vous avez
   écrit jusqu'à la fermeture de l'onglet, mais redemande le code d'installation
   et les mots de passe.

   Si vous cochez **Ajouter une école d'exemple**, l'application se remplit de
   disciplines, de salles, d'horaires, d'élèves d'exemple et de quelques
   absences, pour que vous puissiez l'essayer. Choisissez laquelle : Swingeando
   (24 élèves, prix au mois ou au trimestre), Bosque Swing (50 élèves, un prix
   par période) ou Cabaret Swing (100 élèves, forfaits selon le nombre de
   cours par semaine). Chacune a son propre style, que vous pouvez changer dans
   **Paramètres > Apparence**. Un bouton dans **Paramètres > Système** supprime
   ces données quand vous voulez commencer pour de bon.

Cliquez sur **Installer**. Cela prend quelques secondes (jusqu'à une minute avec
l'école d'exemple). Connectez-vous ensuite avec l'e-mail et le mot de passe que
vous avez choisis.

L'assistant n'apparaît qu'une fois. Il a enregistré la configuration dans le
fichier `api/.env` : ne le supprimez pas et ne le partagez pas, il contient le
mot de passe de la base de données.

## 6. Vérifier la sécurité

**Paramètres > Système > État de l'installation** fait ces vérifications pour
vous et montre chacune en vert ou en rouge. Voici ce que chacune signifie et
comment la corriger.

1. **HTTPS.** Ouvrez l'adresse avec `https://` et vérifiez qu'elle s'affiche.
   Puis, dans **Paramètres > Système**, activez **Forcer HTTPS** pour que
   personne ne se connecte sans chiffrement. L'application l'écrit dans son
   fichier `.htaccess` et le remet après chaque mise à jour. (Si votre panneau
   a sa propre option pour forcer HTTPS, dans cPanel sous **Domaines**, elle
   convient aussi.)

2. **Fichiers privés.** Ouvrez `https://votre-adresse/api/.env` dans le
   navigateur. Vous devez voir l'application ou une erreur, jamais un texte
   contenant `DB_PASSWORD`. Si vous voyez ce texte, votre hébergement ignore les
   fichiers `.htaccess` : n'utilisez pas l'application et contactez votre
   hébergeur.

3. **Fichiers secrets.** L'application ne laisse lire `api/.env`, les journaux
   et les copies de la base de données qu'à votre compte d'hébergement : un
   autre client du même serveur ne peut donc pas les lire sur le disque. Si la
   ligne **Fichiers secrets sur le serveur** n'est pas verte, elle indique quoi
   faire.

4. **Copies de la base de données.** La ligne reste orange tant qu'un
   responsable n'a pas téléchargé de copie : elles sont enregistrées sur le même
   hébergement que l'application. Voir **Copies de la base de données et
   changement d'hébergeur**, plus bas.

5. **Connexion en deux étapes des responsables.** Un responsable voit et peut
   copier toutes les données de l'école. Activez-la dans **Mon profil** ; s'il y
   a plusieurs responsables, activez aussi **L'exiger des responsables** dans
   **Paramètres > Règles de l'école**.

6. **Seulement si l'application est derrière un CDN ou un proxy** comme
   Cloudflare (la plupart des écoles peuvent passer ce point). L'application
   limite les connexions ratées par visiteur et, par défaut, elle ne se fie pas
   à l'adresse du visiteur transmise par un proxy, car n'importe qui pourrait la
   falsifier. Derrière un tel service, tous les visiteurs auraient donc l'air
   d'être le même. Ajoutez une ligne à `api/.env` avec les adresses du service,
   séparées par des virgules, par exemple
   `DANCE_TRUSTED_PROXIES=173.245.48.0/20,103.21.244.0/22` (Cloudflare publie sa
   liste).

## 7. Configurer l'e-mail

Sans e-mail, l'application fonctionne, mais les élèves ne reçoivent pas
l'invitation à créer leur mot de passe et personne ne peut réinitialiser un mot
de passe oublié.

1. Dans le panneau de l'hébergement, sous **Comptes de messagerie** (Email
   Accounts), créez un compte, par exemple `cours@monecole.com`. Cliquez sur
   **Connecter des appareils** (Connect Devices) ou **Configurer le client de
   messagerie** (Configure Mail Client) pour voir ses informations : le
   **serveur sortant (SMTP)**, le **port** (en général 465) et le nom
   d'utilisateur (en général l'adresse complète).
2. Dans l'application, allez dans **Paramètres > E-mail**, saisissez
   ces informations et le mot de passe du compte, puis votre propre mot de passe
   de responsable (demandé à chaque fois, pour que personne ne puisse détourner
   l'e-mail de l'école depuis un ordinateur laissé sans surveillance), et
   cliquez sur **Enregistrer**. Si vous changez plus tard le serveur ou
   l'utilisateur, saisissez aussi à nouveau le mot de passe du compte e-mail.
3. Cliquez sur **Envoyer un e-mail de test**. Un e-mail arrive à votre adresse
   de responsable. S'il n'apparaît pas au bout de quelques minutes, regardez
   dans les courriers indésirables.

En cas d'erreur, vérifiez le serveur et le mot de passe, ou essayez le port
`587`. Vous pouvez aussi utiliser un compte d'un autre fournisseur d'e-mail qui
permet le SMTP.

Si l'erreur dit que le serveur n'a pas répondu et que les informations sont
correctes, votre hébergeur bloque peut-être les e-mails sortants. Certains le
font, surtout avec les serveurs virtuels (VPS). Cherchez dans son panneau un
pare-feu (firewall) qui bloque les ports `465` et `587`, ou demandez à son
support de les ouvrir.

> Si une personne à l'aise avec la technique préfère le régler dans `api/.env`
> (les valeurs `MAIL_`), cela marche aussi : l'application utilise ce fichier
> tant que le formulaire des Paramètres est vide.

### Limites d'envoi et spam

Les fournisseurs de messagerie limitent le nombre d'e-mails qu'un compte envoie
et le bloquent un moment quand il dépasse. Dans **Paramètres > E-mail**, réglez
**E-mails par heure, au maximum** et **E-mails par jour, au maximum** un peu en
dessous de la limite de votre fournisseur, pour garder une marge pour les
e-mails que vous envoyez vous-même. Pour les fournisseurs de ce tableau,
l'application conseille elle-même les nombres :

| Compte | Autorise (décembre 2026) |
| --- | --- |
| Gmail gratuit | 500 par jour |
| Google Workspace | 2 000 par jour |
| Hostinger Business Starter | 1 000 par jour |
| Hostinger Business Standard ou Premium | 3 000 par jour |
| IONOS | 50 par heure la première semaine, 500 après un mois |
| OVHcloud (MX Plan) | environ 200 par heure |
| Brevo, offre gratuite | 300 par jour |

Pour les autres, cherchez « limites d'envoi » dans l'aide de votre fournisseur.

Pour que vos e-mails ne soient ni refusés ni classés dans les spams, votre
domaine doit s'en porter garant avec deux enregistrements, **SPF** et **DKIM**.
La plupart des hébergeurs les ajoutent eux-mêmes ; dans cPanel, ils se trouvent
sous **Email Deliverability** (délivrabilité des e-mails). **Paramètres >
Système > État de l'installation** indique si votre domaine les a.

## 8. Ajouter la tâche planifiée

Les nouvelles des places libres, par notification ou par e-mail, et la boîte d'envoi (annulations, invitations de
groupe) partent grâce à une tâche que le serveur lance tout seul. Dans le
panneau de l'hébergement, ouvrez **Tâches Cron** (Cron Jobs) et ajoutez-en une
qui s'exécute **chaque minute** (ou toutes les cinq minutes, si l'hébergement ne
permet pas moins) avec cette commande, en remplaçant le chemin par celui du
dossier de l'étape 2 :

```
php /home/votreutilisateur/public_html/cours.monecole.com/api/artisan schedule:run
```

Certains panneaux demandent le chemin complet de PHP, par exemple
`/usr/local/bin/php`. **Paramètres > Système** indique quand la tâche s'est
exécutée pour la dernière fois. Sans elle, l'application envoie quand même ces
nouvelles pendant que quelqu'un l'utilise, mais plus tard.

## 9. Commencer

- Si vous avez installé l'école d'exemple, supprimez-la dans **Paramètres >
  Système** avant d'ajouter vos vrais élèves.
- Le [Guide du responsable](manager.md) explique comment préparer l'école, les
  horaires, les élèves et les inscriptions.

## Passer à une nouvelle version

Une mise à jour ne supprime rien : les élèves, les cours et les réglages restent.
Faites-la à un moment calme, car l'application est indisponible pendant quelques
minutes.

### 1. Sauvegarder votre configuration

Dans le gestionnaire de fichiers, téléchargez `api/.env` et gardez-le dans un
endroit privé. L'application copie elle-même la base de données juste avant la
mise à jour (étape 3) ; pour en garder une autre copie sur votre ordinateur,
cliquez sur **Faire une copie maintenant** dans **Paramètres > Système > Copies
de la base de données** et téléchargez-la.

### 2. Envoyer la nouvelle version

Ne téléchargez les nouvelles versions qu'à l'adresse indiquée par l'application
dans **Paramètres > Système** : cet avis n'apparaît que si le fichier de version
porte la signature de l'éditeur. Pour les personnes à l'aise avec la technique :
chaque zip est accompagné d'une signature `.minisig`, que la commande `minisign
-Vm twist-and-click-<version>.zip -p minisign.pub` compare avec le fichier
`minisign.pub` de la version installée en ce moment.

1. Dans le gestionnaire de fichiers, allez dans le dossier de l'application.
2. Envoyez le nouveau zip et extrayez-le dans ce même dossier. Quand le panneau
   le demande, choisissez de **remplacer** les fichiers existants (overwrite).
3. Supprimez le zip.

Le zip ne contient ni `api/.env` ni rien de `api/storage` : votre configuration
et vos données restent comme elles étaient. Ne supprimez ni l'un ni l'autre.

La nouvelle version remplace `.htaccess`. Si **Forcer HTTPS** était activé,
l'application le réécrit toute seule dès que quelqu'un l'utilise.

### 3. Mettre à jour la base de données

Ouvrez l'application et connectez-vous comme responsable. Si la nouvelle version
modifie la base de données, vous verrez l'écran **Une nouvelle version est là** :
cliquez sur **Mettre à jour maintenant**. Avant de changer quoi que ce soit,
l'application enregistre une copie de la base de données. Pendant ce temps, les
élèves voient un message disant que l'école se met à jour.

**Paramètres > Système** affiche le numéro de la version installée.

### Si quelque chose se passe mal

Dans **Paramètres > Système > Copies de la base de données**, cliquez sur
**Restaurer cette copie** sur celle marquée **Avant une mise à jour** : les
données redeviennent comme elles étaient. Si la nouvelle version ne marche pas du
tout, envoyez et extrayez aussi le zip de la version précédente.

## Copies de la base de données et changement d'hébergeur

L'application enregistre une copie de la base de données chaque jour et avant
chaque mise à jour, dans `api/storage/app/private/backups`. Elle garde les
copies quotidiennes d'une semaine, les cinq dernières des autres et celle
d'avant la dernière mise à jour.

Ces copies sont sur le même hébergement que l'application : s'il est perdu,
elles partent avec lui. Environ une fois par mois, un responsable ouvre donc
**Paramètres > Système > Copies de la base de données**, clique sur
**Télécharger** sur la plus récente, saisit son mot de passe et garde le fichier
dans un endroit privé (il contient le nom, l'e-mail et le téléphone de tous les
élèves). L'**État de l'installation** passe à l'orange après 30 jours sans
téléchargement, et au rouge quand la copie quotidienne ne se fait plus.

Une copie contient la base de données et rien d'autre. Pour remonter l'école
ailleurs, il vous faut aussi, gardés en lieu sûr :

- `api/.env`, téléchargé une fois. Sa ligne `APP_KEY` est la clé qui protège le
  mot de passe de l'e-mail, les clés de la connexion en deux étapes et les
  e-mails en attente d'envoi.
- Les habillages ajoutés par l'école (leurs fichiers ZIP) et, si vous voulez les
  conserver, les vidéos récap (`api/storage/app/private/recaps`).

**Changer d'hébergeur pendant que l'ancien fonctionne.** Copiez tous les
fichiers du dossier, y compris `api/.env` et `api/storage`, exportez la base de
données depuis l'outil de bases de données de l'hébergeur (phpMyAdmin) et
importez-la chez le nouvel hébergeur. Si les informations de la base de données
changent, corrigez les valeurs `DB_` dans `api/.env`.

**Repartir d'une copie téléchargée.**

1. Installez l'application chez le nouvel hébergeur comme aux étapes 1 à 5,
   avec une base de données neuve et vide. Prenez la version la plus récente,
   jamais une version plus ancienne que celle de l'école : l'application refuse
   une copie enregistrée avec une version plus récente que la sienne. N'importe quel
   nom d'école et n'importe quel responsable conviennent : la copie les remplace.
2. Dans le gestionnaire de fichiers, ouvrez le nouveau `api/.env` et remplacez
   sa ligne `APP_KEY` par celle du `api/.env` que vous avez gardé.
3. Connectez-vous et ouvrez **Paramètres > Système**. L'application enregistre
   sa première copie, ce qui crée le dossier `api/storage/app/private/backups`.
4. Envoyez votre copie dans ce dossier, sous le nom avec lequel elle a été
   téléchargée, et rechargez la page : elle apparaît dans la liste.
5. Cliquez sur **Restaurer cette copie** sur celle-ci et saisissez votre mot de
   passe.
6. Reconnectez-vous, cette fois avec l'e-mail et le mot de passe que vous aviez
   à l'école. Le responsable de l'étape 1 n'existe plus.
7. Ajoutez à nouveau les habillages, puis suivez les étapes 6 à 8 (sécurité,
   e-mail, tâche planifiée). Le compte e-mail vient avec la copie : envoyez un
   e-mail de test.

Sans l'ancienne `APP_KEY`, toutes les données de l'école sont là, mais
l'application ne peut plus lire le mot de passe de l'e-mail ni les clés de la
connexion en deux étapes. Saisissez à nouveau le mot de passe de l'e-mail dans
**Paramètres > E-mail** ; les élèves ont besoin d'un nouveau lien
vers le calendrier. La connexion en deux étapes est alors désactivée pour tout
le monde : tant que chacun ne l'a pas réactivée dans **Mon profil**, son mot de
passe suffit pour se connecter. Si vous êtes responsable, faites-le tout de
suite.

## Lignes facultatives dans `api/.env`

L'assistant n'y écrit que ce qui est propre à votre école. Personne n'a besoin des
lignes ci-dessous, mais quelqu'un de technique peut en ajouter, chacune sur sa
propre ligne. Les changements comptent dès la page suivante.

| Ligne | À quoi elle sert |
| --- | --- |
| `DANCE_BACKUP_PATH=/home/votreutilisateur/copies` | Un autre dossier pour les copies de la base de données. Hors du dossier du site. |
| `DANCE_RECAP_PATH=/home/votreutilisateur/videos` | Un autre dossier pour les vidéos récap des cours. |
| `DANCE_SKINS_PATH=/home/votreutilisateur/habillages` | Un autre dossier pour les habillages que vous ajoutez. |
| `DANCE_LEAKED_PASSWORD_CHECK=false` | Les nouveaux mots de passe ne sont plus comparés à la liste de ceux qui ont fuité. |
| `DANCE_TRUSTED_PROXIES=…` | Les adresses d'un CDN ou d'un proxy devant l'application (étape 6). |
| `MAIL_HOST=…`, `MAIL_PORT=587`, `MAIL_USERNAME=…`, `MAIL_PASSWORD=…` | Le compte e-mail, tant que le formulaire de **Paramètres > E-mail** est vide. |

Si vous changez l'un des trois dossiers, déplacez dans le nouveau ce que contient
l'ancien.

## Problèmes courants

**Une ligne rouge dans « Vérifier le serveur ».**

- *Version de PHP* : revenez à l'étape 1 et choisissez 8.3 ou plus récent.
- *Extension PHP* : la page de la version de PHP du panneau a en général une
  liste d'extensions ; activez celle qui manque (par exemple `pdo_mysql`).
- *Dossier accessible en écriture* : dans le gestionnaire de fichiers, faites un
  clic droit sur le dossier indiqué (`api/storage`, `api/bootstrap/cache` ou
  `api`), choisissez **Modifier les permissions** (Change Permissions) et mettez
  `755`. Si la ligne reste rouge, essayez `775`. Faites de même pour les dossiers
  qui se trouvent dans `api/storage`.

**« Connexion à la base de données impossible ».** Vérifiez que le nom de la base
de données et celui de l'utilisateur comprennent le préfixe de votre compte, que
l'utilisateur a été ajouté à la base de données avec tous les privilèges, et
le serveur.

**Page blanche ou « Erreur 500 ».** Vérifiez la version de PHP et que le fichier
`.htaccess` est bien dans le dossier principal et dans `api`. Le détail des
erreurs est dans `api/storage/logs`.

**« Not Found » en rechargeant une page de l'application.** Le `.htaccess` du
dossier principal manque, ou l'hébergement n'autorise pas les fichiers
`.htaccess`. Extrayez à nouveau le zip avec l'affichage des fichiers masqués
activé.

**« Les fichiers privés ne peuvent pas être téléchargés depuis le web » est en
rouge.** Votre navigateur a demandé `api/.env` et `api/composer.json` à votre
adresse et les a obtenus : votre hébergement ignore `api/.htaccess`, et après
l'installation n'importe qui pourrait télécharger le mot de passe de la base de
données. Envoyez à nouveau les fichiers `.htaccess` (avec les fichiers masqués
affichés) ou demandez à votre hébergeur de les autoriser (`AllowOverride All`
dans Apache). N'installez pas tant que la ligne n'est pas verte.

**« Le code d'installation n'est pas correct ».** Copiez à nouveau le code du
fichier `install-code-….php` dans `api/storage/app` ; seuls comptent les lettres
et les chiffres, pas les tirets ni les majuscules. Si le fichier n'y est pas,
rechargez la page d'installation et il sera recréé (`api/storage` doit être
accessible en écriture).

**La page d'installation réapparaît.** Le fichier
`api/storage/app/installed.json` manque, en général parce que le dossier
`api/storage` a été supprimé. Restaurez votre sauvegarde. Sans sauvegarde, votre
école est toujours dans la base de données :

- Si `api/.env` est encore là, créez un fichier vide nommé `installed.json` dans
  `api/storage/app` et rechargez la page.
- Si `api/.env` a disparu aussi, installez dans une base de données neuve et vide,
  puis importez par-dessus une copie de l'ancienne avec l'outil de bases de données
  de votre hébergeur (phpMyAdmin).

L'assistant n'installe jamais par-dessus une base de données qui contient déjà une
école.

**J'ai oublié le mot de passe du responsable.** Utilisez **Mot de passe
oublié ?** sur la page de connexion. Il faut que l'e-mail soit configuré : mieux
vaut donc le faire juste après l'installation.

**J'ai perdu mon téléphone** (connexion en deux étapes). Connectez-vous avec l'un
des codes de récupération gardés lors de l'activation, puis désactivez et
réactivez la connexion en deux étapes dans **Mon profil** avec le nouveau
téléphone. Sans codes de récupération, un responsable peut la désactiver pour un
élève (sur sa page) ou un professeur (dans **École > Professeurs**). Pour un
responsable, un autre responsable ne le peut pas : la personne qui gère
l'hébergement ouvre son terminal (SSH, ou le terminal du panneau) et lance, avec
l'e-mail du responsable :

```
php /home/votreutilisateur/public_html/cours.monecole.com/api/artisan two-factor:off responsable@monecole.com
```

Ce responsable se connecte alors avec son seul mot de passe et peut la réactiver.

**« Notifications sur le téléphone » est en orange dans l'état de l'installation.** Les notifications
partent de votre hébergement vers les services de Google, Apple, Mozilla et
Microsoft, et le vôtre ferme cette sortie. Demandez à votre hébergeur d'autoriser
les connexions HTTPS sortantes (port 443) vers `fcm.googleapis.com`,
`*.push.apple.com`, `*.push.services.mozilla.com` et `*.notify.windows.com`. En
attendant, ces nouvelles partent par e-mail. Les notifications demandent aussi que
l'application soit ouverte en `https`.

**Habillages.** Ceux que l'école ajoute dans **Paramètres > Apparence** sont des
dossiers dans `api/storage/app/skins`. Vous pouvez aussi y copier vous-même le
dossier d'un habillage. Les copies de la base de données ne les incluent pas. Le
guide [Créer un habillage](skins.md) explique ce qu'il contient.

**Vidéos récap.** Elles sont gardées dans `api/storage/app/private/recaps`, un
dossier qui ne peut pas être ouvert depuis le web. Pour les garder ailleurs, par
exemple sur un disque plus grand, écrivez le dossier dans `api/.env` sous la forme
`DANCE_RECAP_PATH=/chemin/du/dossier` et donnez-lui le droit d'écriture. Les
copies de la base de données ne les incluent pas : copiez aussi ce dossier si
vous voulez les conserver. Pour réduire une vidéo, l'application doit être ouverte
en https dans un Chrome, Edge ou Safari à jour ; ailleurs, l'original est envoyé
si c'est une vidéo H.264 de 200 Mo au maximum.

**Votre propre serveur avec nginx.** Pour les personnes à l'aise avec la
technique : le zip contient `nginx.conf.example`, avec la configuration
équivalente aux fichiers `.htaccess`.
