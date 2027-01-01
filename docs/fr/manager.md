# Guide du responsable

Ce guide explique comment utiliser Twist and Click en tant que responsable de
l'école : ce qu'il faut préparer au début, le travail de tous les jours et ce
que voient les élèves. Pour installer ou mettre à jour l'application, consultez
le [Guide d'installation](install.md).

## Premiers pas

Sur un ordinateur, le menu est à gauche : en haut, les écrans de tous les jours
(**Aujourd'hui**, **Calendrier**, **Élèves**, **Inscriptions**, **Événements**,
**Statistiques**) et, en dessous, le groupe **Configuration** (**École**,
**Paramètres**). Sur un téléphone, la barre du bas contient **Aujourd'hui**,
**Calendrier** et **Élèves**, et le reste est sous **Plus**.

Préparez l'école dans cet ordre, car chaque étape utilise la précédente :

1. **École** : les disciplines avec leurs niveaux, les salles, les périodes et
   les congés.
2. **Calendrier** : les cours qui se répètent chaque semaine (**Nouveau
   cours**).
3. **Élèves** : ajoutez-les et envoyez-leur l'invitation.
4. **Inscriptions** : mettez chaque élève dans ses cours de la période.

Si vous avez installé l'école d'exemple, regardez comment elle est organisée,
puis supprimez-la dans **Paramètres > Système > Supprimer les données
d'exemple**.

Sur tous les écrans, si vous partez ou fermez une fenêtre avec des modifications
non enregistrées, l'application vous le demande d'abord ; **Continuer** laisse
tout en l'état. **Annuler** ferme la fenêtre sans rien demander. S'il manque
quelque chose quand vous appuyez sur **Enregistrer**, l'application vous y mène.

## École

**Disciplines et niveaux.** Une discipline est un style de danse, par exemple le
Lindy hop ou le tango. Elle peut être :

- **À deux** : les élèves dansent comme _leader_, comme _follower_ ou les deux.
  L'application compte combien il y en a dans chaque rôle, pour chaque cours.
- **Individuelle** : sans rôles, par exemple le Solo jazz. Si vous la passez à
  deux plus tard, ses élèves n'ont pas encore de rôle : l'application vous le
  demande avant, et **Inscriptions** signale ces cours jusqu'à ce que vous
  disiez qui est leader et qui est follower.

Chaque discipline a ses niveaux. Faites-les glisser pour les ranger du plus
facile au plus difficile : l'ordre compte pour les places libres. Chaque
discipline montre ses cours hebdomadaires et ses élèves de cette période, et
chaque niveau ses élèves. Cliquez sur une discipline ou un niveau pour le
modifier ; **Supprimer** se trouve dans ce formulaire.

**Salles.** Deux cours ne peuvent pas avoir lieu dans la même salle en même
temps. Chaque salle est une carte avec sa capacité, le nombre de cours et
d'heures par semaine qu'elle accueille, et son cours le plus rempli de la
période par rapport à la capacité (« 15 places prises sur 20 »). **Voir dans le
calendrier** ouvre le calendrier sur cette salle.

**Périodes.** Une période est la durée d'une inscription : un mois, deux mois ou
un trimestre. Les cours hebdomadaires deviennent des séances datées pour chaque
semaine de la période. Les périodes ne peuvent pas se chevaucher, et une période
dure un an au maximum. La période actuelle vient d'abord, avec son avancement
(« Semaine 12 sur 14 · 12 jours restants »), puis les suivantes et enfin,
repliées, celles qui sont passées. Chaque carte montre ses semaines, ses dates
de cours, les dates sans cours à cause des congés et les élèves inscrits. Un
avis jaune prévient quand il y a, entre deux périodes, des jours qu'aucune
période ne couvre : il n'y a pas cours ces jours-là.

**Élèves par cours**, dans le formulaire d'une période, déplie la liste des
cours pour dire combien d'élèves chacun accepte pendant cette période. Laissez
un cours vide pour utiliser la capacité de sa salle, affichée en gris. Le nombre
peut être plus petit ou plus grand que celui de la salle. Une nouvelle période
commence avec les nombres de la dernière. Rien ne vous bloque : vous pouvez
inscrire plus d'élèves, et **Inscriptions** indique combien dépassent la limite.

Le bouton **Prix** sur la carte d'une période fixe ce que coûte chaque cours
hebdomadaire où un élève est inscrit, avec un ou plusieurs **modes de
paiement** : **pour toute la période**, **par trimestre**, **par mois**, **par
semaine** ou **par cours** (chaque date de cours ; les congés et les dates
annulées ne sont pas comptés). Chaque école fait ainsi payer à sa façon et peut
proposer, par exemple, 50 € par mois ou 140 € par trimestre, moins cher si l'on
paie en une fois. Une personne inscrite pour une partie seulement d'un mois ou
d'un trimestre paie sa part. Avec plusieurs modes de paiement, vous choisissez
celui des nouvelles inscriptions. La même fenêtre permet de donner leur propre
prix, pour chaque mode de paiement, aux cours qui coûtent autre chose (un cours
de 90 minutes, par exemple). Une nouvelle période copie les prix de la
précédente. Une fois les prix fixés, **Statistiques > Revenus** calcule ce que
l'école devrait encaisser. La devise se choisit dans **Paramètres > Règles de
l'école**.

Les **forfaits** fixent le prix selon le nombre de cours par semaine de chaque
élève, comme le font beaucoup d'écoles : par exemple Solo (1 cours) à 45 € par
mois, Double (2 cours) à 80 € et Complet (3 cours) à 110 €. Ajoutez-les sous
**Forfaits**, dans la même fenêtre, avec un prix pour chaque mode de paiement
sauf par cours : un forfait vaut pour tant de cours par semaine, pas pour chaque
date. Un élève inscrit à plus de cours que le plus grand forfait paie celui-ci,
plus les forfaits qui conviennent au reste (5 cours = Complet + Double), et les
cours qu'aucun forfait ne couvre coûtent le prix normal. Les cours qui ont leur
propre prix restent en dehors des forfaits.

Les **couples** peuvent payer moins que deux personnes séparées. Sous
**Couples : deux partenaires ensemble**, dans la même fenêtre, saisissez ce que
les deux paient ensemble pour un cours, pour chaque mode de paiement : 72 € par
mois, par exemple, au lieu de 40 € chacun. Chacun en doit la moitié. Laissez ce
champ vide si les couples paient comme tout le monde. Un cours qui a son propre
prix peut aussi avoir le sien par couple ; sinon, chacun des deux paie le prix
de ce cours. Un cours dansé en couple à ce prix ne compte pas pour un forfait.
Le prix s'applique tant que les deux sont partenaires dans **Inscriptions** :
s'ils commencent ou arrêtent en cours de route, seuls les jours où ils sont
ensemble coûtent moins cher.

Un **cours à l'unité** a aussi son prix, pour une personne non inscrite qui
vient une seule fois, comme un visiteur d'une autre ville. Il se trouve dans la
même fenêtre, et un cours qui coûte autre chose peut avoir le sien. Si vous
laissez ce champ vide, c'est le prix par cours (chaque date), quand vous le
proposez.

**Congés.** Il n'y a pas cours pendant les congés : les séances apparaissent
annulées, et reviennent toutes seules si vous supprimez le congé. Chaque congé
montre ses dates, sa durée en jours, sa période et le nombre de cours qu'il
annule. Les cours déjà donnés ne sont jamais annulés. Les prochains viennent
d'abord ; ceux qui sont passés sont repliés. Quand vous en ajoutez ou modifiez
un, le formulaire dit avant d'enregistrer quels cours il annule et combien
d'élèves et de professeurs sont concernés. Laissez la case cochée et chacun est
prévenu une seule fois, avec tous ses cours annulés. Si vous raccourcissez ou
supprimez un congé, les cours qui ont finalement lieu peuvent être annoncés de
la même façon. Le dernier jour se remplit tout seul avec le premier ; changez-le
si le congé dure plus longtemps. Une date que vous aviez déplacée à une autre
heure ou dans une autre salle garde cette salle, au cas où vous supprimeriez le
congé. Pour la libérer, ouvrez la date et choisissez **Annuler cette date pour
de bon** dans son menu.

**Professeurs.** Chaque professeur a un compte et reçoit un e-mail pour créer
son mot de passe. Choisissez ce qu'il voit : **Seulement ses cours** ou **Tout
le calendrier** (pour qui fait des remplacements). Dans les deux cas, il peut
marquer les absents sur les dates qu'il voit. Chaque professeur montre ses
cours ; pour donner ses professeurs à un cours, cochez-les dans le formulaire du
cours (voir Calendrier). Les professeurs désactivés ne peuvent pas se connecter.
Les noms de professeurs écrits sur des cours avant l'arrivée des comptes
figurent sous **Noms de professeurs sans compte** : **Créer un compte**
transforme un nom en un professeur qui reprend ces cours.

**Badges.** Les badges propres à l'école, que vous donnez vous-même (voir
**Progrès et badges**).

Pour modifier une salle, une période ou un congé, cliquez sur sa carte ; celle
d'une période a aussi un bouton **Modifier**. **Supprimer** se trouve dans ce
formulaire. Si raccourcir une période, ou la supprimer, emporte des élèves, des
absences annoncées ou des places prises, l'application vous dit combien et
demande avant ; en la raccourcissant, elle le demande aussi pour les dates qui
ont leur propre horaire, salle ou professeur. Si c'était une erreur, remettez les
anciennes dates : les cours que vous aviez annulés reviennent annulés, et les
absences annoncées reviennent aussi. Une date avec son propre horaire, sa propre
salle ou son propre professeur revient comme chaque semaine.

## Calendrier

Le calendrier montre les cours réels de chaque semaine, avec une couleur par
discipline, l'heure de début et de fin, la salle et les professeurs, combien des
inscrits viennent, et un avertissement quand il manque un rôle. S'il y a
plusieurs salles, les onglets du haut les montrent une par une. Sur un
téléphone, il montre un jour à la fois : choisissez le jour dans la rangée du
haut.

**Cours hebdomadaires.** C'est aussi dans le calendrier que se préparent les
horaires. Cliquez sur **Nouveau cours**, ou sur le **+** d'un jour, et
choisissez la discipline, le niveau, la salle, le jour, l'heure, la durée et les
professeurs (cochez leurs comptes, ou écrivez un nom seulement pour un
professeur qui n'en a pas). Le cours se répète chaque semaine dans toutes les
périodes, à partir de la date indiquée dans **À partir de quelle date** (la
semaine que vous regardez, ou aujourd'hui). Le crayon d'un cours modifie ce
cours hebdomadaire : le changement s'applique à toutes les semaines.

- **Changer le jour, l'heure, la durée ou la salle à partir d'une date.**
  Choisissez dans **À partir de quelle date** quand le changement commence ; les
  dates d'avant restent comme elles sont. Le reste (niveau, professeurs, places
  libres) change dès aujourd'hui, et les cours déjà donnés gardent le niveau et
  les professeurs qu'ils avaient. Le formulaire dit combien d'élèves sont
  concernés et, si vous laissez la case cochée, ces élèves et les professeurs
  qui ont un compte sont prévenus, avec l'ancien et le nouvel horaire. Les
  élèves voient aussi le changement dans **Mes cours**.
- **Changer qui le donne chaque semaine.** Cochez ou décochez des professeurs dans
  le même formulaire. Ceux qui rejoignent ou quittent le cours sont prévenus, sauf
  si vous décochez la case.
- Chaque cours peut avoir un changement en attente de sa date. Quand vous
  modifiez à nouveau le cours, le formulaire le montre, avec **Supprimer le
  changement** pour laisser le cours comme il était.
- Pour changer l'heure, la salle ou le professeur d'une seule date, l'annuler ou
  bloquer ses places libres, ouvrez-la. Elle ne peut pas passer à un autre jour.
  Une horloge à côté de l'heure signale les dates qui ont une autre heure, une
  autre salle ou un autre professeur.
- Si changer le jour ou l'heure supprime des dates qui ont déjà des absences,
  des places libres prises ou un horaire, une salle ou un professeur à elles,
  l'application
  vous dit combien et demande votre accord avant de continuer.
- Si enregistrer un cours laisse un élève ou un professeur avec deux cours à la
  même heure, l'application vous dit qui et dans quel cours, et demande votre
  accord avant de continuer. Vous pouvez l'enregistrer quand même et régler cela
  plus tard.
- **Désactiver** un cours supprime ses dates à venir mais garde son historique.
  Ses élèves le quittent : ils ne comptent plus dans les revenus prévus et
  peuvent rejoindre le cours qui le remplace. L'application vous dit combien ils
  sont et demande d'abord. L'application ne les prévient pas : prévenez-les
  vous-même. Les cours inactifs sont dans la liste repliée **Cours
  inactifs**, sous la semaine, où vous pouvez les modifier ou les réactiver. Un
  cours réactivé est vide : inscrivez-y de nouveau ses élèves. Un cours qui a déjà eu
  lieu ne peut pas être supprimé : désactivez-le.
- **Ne jamais ouvrir de places libres dans ce cours** empêche les élèves
  d'autres cours d'y combler les vides.
- Les jours qu'aucune période ne couvre encore, les cours hebdomadaires
  apparaissent avec un contour en pointillé et sans dates, pour que vous
  puissiez préparer les horaires avant d'ajouter la période. Quand la période
  suivante existe déjà, le calendrier dit quand elle commence et vous amène à
  cette semaine.

**Une date de cours.** Cliquer sur un cours ouvre cette date : son état, trois
chiffres (présents, leaders / followers et places libres), et les participants
en deux colonnes, _leaders_ et _followers_, où ceux qui prennent une place libre
figurent dans leur rôle. Ceux qui ont dit ne pas pouvoir venir sont listés à
part, sous **Absents**. Sur un écran large, **Modifier le cours hebdomadaire**
et **Bloquer les places libres** sont des boutons en haut ; sur un écran plus
petit, ils sont sous **Plus**, avec le reste :

- **Modifier le cours hebdomadaire** (toutes les semaines, à partir de la date
  que vous choisissez).
- **Changer l'horaire ou la salle, ce jour uniquement** : les autres semaines
  restent comme elles sont. Les élèves et les professeurs voient sur cette date
  ce qui a changé et ce qui est habituel et, si la case est cochée, ils sont
  prévenus, avec l'ancien et le nouveau. Si la salle est prise à cette
  heure-là, l'application vous dit par quel cours. **Revenir à l'habitude**
  annule le changement. Si vous modifiez plus tard le cours hebdomadaire, cette
  date garde le sien, sauf si le cours passe à un autre jour de la semaine :
  elle est alors supprimée, et l'application vous le demande avant.
- **Changer qui donne le cours, ce jour-là uniquement** : cochez les professeurs
  de cette date, ou saisissez le nom de quelqu'un sans compte. La liste dit qui
  donne un autre cours à cette heure-là et qui a prévenu ne pas pouvoir venir.
  Les élèves voient le nouveau nom. La personne qui prend le relais voit cette
  date dans son calendrier, avec qui vient, même si elle ne voit que ses propres
  cours, et est prévenue de ses changements. Si la case est cochée, les
  professeurs concernés sont prévenus. **Revenir à l'habitude** annule le
  changement. Si vous désactivez ensuite cette personne, ses dates reviennent
  aux professeurs habituels, qui sont prévenus. Si le professeur habituel avait
  dit qu'il ne peut pas venir, la date revient sous **À surveiller**.
- **Annuler ce cours** (par exemple quand un professeur est malade), ou
  **Revenir sur l'annulation**. Vous pouvez ajouter une note et laisser cochée
  la case **Prévenir les élèves et les professeurs de ce cours** :
  les inscrits (et ceux qui avaient pris une place libre) et les professeurs du
  cours qui ont un compte sont alors prévenus, avec la note. Il en va de
  même si vous revenez sur l'annulation : ils apprennent que le cours a
  finalement lieu. Si un élève du cours avait pris entre-temps une place dans un
  autre à la même heure, il la rend, et l'application vous le dit. Si la date
  est déjà passée, personne n'est prévenu.
- **Bloquer les places libres**, pour cette date seulement.

**Quand il manque quelqu'un.** S'il manque des _leaders_ ou des _followers_ à
une date d'un cours à deux, leur colonne dit combien, avec **Ajouter
quelqu'un**. Les élèves qui ont le bon niveau et le bon rôle viennent d'abord ;
vous pouvez aussi voir les autres, avec la raison pour laquelle ils n'étaient
pas dans la première liste. Ceux qui sont en pause ou dans un autre cours à la
même heure ne peuvent pas être choisis. La personne ajoutée figure tout de suite
sur la liste, pour ce jour seulement : parlez-lui donc d'abord ; si la case est
cochée, l'application la prévient aussi. Cela marche aussi avant la fin du délai, et
avec les places libres désactivées ou bloquées. Elle apparaît avec l'étiquette
**Ajouté par l'école**, compte comme une place libre prise, et vous (ou elle)
pouvez libérer la place. Si vous la libérez avant le cours, la personne est
prévenue.

**Une personne qui vient à un seul cours.** Par exemple, pour une personne de
passage qui vient d'une autre ville, cliquez sur **Ajouter un visiteur** à la
date du cours et saisissez son nom, son rôle dans les cours en couple et, si
vous voulez, une note. Elle n'a pas besoin de compte. Elle apparaît avec
l'étiquette **Visiteur** et compte ce jour-là seulement, dans l'équilibre entre
_leaders_ et _followers_, et donc dans les places libres. Le nombre de personnes
la montre à part de vos élèves : « Attendus : 11 sur 12, plus 1 en visite ».
Dans le calendrier de la semaine, c'est un repère de carte avec **+1** à côté du
chiffre. Si un élève de ce cours porte le même nom, l'application demande s'il
s'agit de quelqu'un d'autre avant de l'ajouter. Le cours peut dépasser sa limite
(la capacité de sa salle, ou son propre nombre dans **Élèves par cours**) :
l'application vous dit de combien, sans jamais vous en empêcher. Vous pouvez
aussi la noter après le cours. Sa visite apparaît dans les statistiques du
cours, mais pas dans les présences des élèves. **Retirer** l'enlève de la liste.
L'application n'écrit pas aux visiteurs : si vous annulez ou modifiez une date,
changez le cours hebdomadaire ou ajoutez un congé, elle vous rappelle qui
prévenir vous-même.

**Ce que paie un visiteur**, c'est le prix d'un cours à l'unité, fixé dans les
**Prix** de la période. Vous pouvez en saisir un autre en l'ajoutant, ou cliquer
plus tard sur le montant à côté de son nom ; 0, c'est gratuit. Si le cours n'a
pas ce prix, vous devez saisir ce que la personne paie. Les professeurs ne
voient pas les prix et n'en fixent pas : quand l'un d'eux ajoute un visiteur à
un cours sans prix, vous voyez **Pas de prix** à côté du nom, et **Statistiques
> Revenus** vous le signale aussi. Les revenus prévus comptent ce que paient les
visiteurs dans le mois de leur visite ; personne ne paie un cours annulé.

**Quand un professeur ne peut pas donner un cours**, il le dit depuis sa page du
cours. Vous êtes prévenu, et cela apparaît sous **À surveiller** et sur la
page de la date, avec sa note. Les élèves ne le voient pas. **Choisir qui donne
le cours** met quelqu'un d'autre pour ce jour-là uniquement, et c'est réglé.
Vous pouvez aussi annuler le cours, ou en parler ensemble et cliquer sur
**Marquer comme réglé**.

## Élèves

Cliquez sur **Nouvel élève** et saisissez son nom, son e-mail et, si vous
voulez, son téléphone et sa langue. Avec **Envoyer par e-mail une invitation à
créer un mot de passe**, l'élève reçoit un lien pour créer son mot de passe
(l'e-mail doit être configuré dans **Paramètres**). Si l'invitation n'arrive
pas, renvoyez-la depuis la page de l'élève.

La liste montre 25 élèves par page. Ses chiffres (cours, absences et
disciplines, sous forme de pastilles de couleur avec leurs initiales ; passez le
pointeur sur l'une d'elles pour voir son nom et les niveaux, comme « Lindy hop ·
Intermediate 2 ») portent sur une période : l'actuelle, ou celle que vous
choisissez en haut. À côté, **Toutes les disciplines** limite la liste aux
élèves des disciplines que vous cochez. Les onglets divisent la liste :
**Inscrits**, **Sans cours**, **Non réinscrits**, **Non invités** (aucune
invitation envoyée pour l'instant ; l'onglet n'apparaît que s'il y en a),
**Invitation en attente** et **Inactifs**. Pour voir qui n'est pas encore
inscrit à la prochaine période, choisissez cette période et ouvrez **Sans
cours** ; **Non réinscrits** ne garde que ceux qui ont dansé jusqu'à la fin de
la période précédente, et le filtre des disciplines s'appuie alors sur ce qu'ils
y suivaient (leurs pastilles d'alors sont estompées). La liste se souvient de
vos choix quand vous ouvrez un élève et revenez ; **Effacer les filtres** repart
de zéro.

Au-dessus de la liste se trouvent des actions pour les élèves affichés, ou
seulement pour ceux que vous cochez (sur un ordinateur, chaque ligne a une
case ; celle de l'en-tête coche toute la page). **Rappeler l'inscription** écrit
à ceux qui n'ont aucun cours dans la période de la liste, avec une note de votre
part si vous voulez (un tarif réduit pour les premiers inscrits, une date limite
de réponse), pour leur demander de dire à l'école s'ils veulent continuer à
danser. **Inviter** envoie la première invitation à tous ceux qui n'en ont pas
eu. **Renvoyer l'invitation** l'envoie à nouveau à ceux qui n'ont pas encore
créé de mot de passe. **Exporter en CSV** les télécharge dans une feuille de
calcul avec leurs coordonnées, leur statut, leurs disciplines et niveaux, et
leurs chiffres.

La page de l'élève a des onglets. **Informations** contient ce qui compte
maintenant : en haut, ses **niveaux** d'un coup d'œil (une ligne par style avec
son niveau comme leader et comme follower, les mêmes qu'il voit dans **Mes
niveaux**), ses cours de la période en cours et de la suivante, ses absences de
la période et ses rattrapages et, à côté, ses coordonnées, son invitation et ses
pauses. **Statistiques** montre, pour une période ou pour toutes, sa présence,
ses absences (à temps et hors délai), les places libres prises et les
rattrapages disponibles ; sa présence cours par cours et semaine par semaine ;
les places libres qu'il a prises ; et ce qu'il a utilisé de la limite d'absences
de l'école (« 3 sur 5 »), si vous en avez fixé une. **Badges**, si les réussites
sont activées, montre ses badges et sa série. **Historique** garde ce qui est
terminé : les niveaux par lesquels chacun de ses rôles est passé et toutes les
périodes précédentes, la plus récente d'abord, avec les cours suivis, les
absences (repliées) et un lien vers les statistiques de cette période.

Quand quelqu'un quitte l'école, cliquez sur **Marquer comme parti** sur sa page.
La personne quitte tous ses cours à partir de la date suivante : elle ne compte
plus dans les listes, les équilibres ni les statistiques, les places libres
qu'elle avait prises sont libérées, elle sort des listes d'attente, et elle ne
peut plus se connecter ni être inscrite. Son historique est conservé. Si elle
revient, cliquez sur **Réactiver** et inscrivez-la à nouveau à ses cours.

Les **pauses** (sur la page de l'élève) servent pour une blessure ou un long
voyage : indiquez le premier jour, le dernier si vous le connaissez, et une
raison que seuls les responsables voient. À ces dates, l'élève n'est pas sur les
listes de ses cours, sa place s'ouvre à d'autres et rien ne compte ni pour ni
contre lui : aucun rattrapage n'est gagné, la limite d'absences, les séries de
semaines et les badges sautent ces dates, et il ne peut pas signaler d'absence
pour elles (son calendrier dit **En pause**). S'il avait pris des places libres
à ces dates, il les perd et apprend lesquelles. Vous pouvez
modifier ou supprimer une pause à tout moment.

**Importer** ajoute beaucoup d'élèves d'un coup à partir d'une feuille de calcul
enregistrée en CSV (Excel et Google Sheets savent le faire), avec leur nom, leur
e-mail et, si vous voulez, leur téléphone. L'application devine à quoi
correspond chaque colonne (vous pouvez le changer), montre ce qu'elle va ajouter
et saute les lignes avec des erreurs ou dont l'e-mail existe déjà. Vous pouvez
ensuite envoyer les invitations par e-mail à tous ceux que vous avez importés.

## Inscriptions

Choisissez la période et ouvrez un cours pour voir qui est inscrit et dans quel
rôle. **Ajouter un élève** inscrit quelqu'un. Les cours à deux qui n'ont pas
autant de _leaders_ que de _followers_ sont signalés. Quand un cours a une
limite (la capacité de sa salle, ou son propre nombre dans **Élèves par cours**,
dans le formulaire de la période), il montre ses places prises (« 8 places sur
40 ») et le signale quand il est complet. Vous pouvez toujours ajouter des
élèves : il indique alors combien sont en trop (« 42 élèves, 2 au-dessus de la
limite de 40 »).

**Quand quelqu'un demande un cours**, utilisez **Trouver une place dans un
cours** au-dessus de la liste : choisissez son niveau et son rôle. Les cours où
ce rôle manque viennent d'abord, puis ceux qui ont de la place, ceux qui ont de
la place mais où quelqu'un resterait sans partenaire, et enfin les cours
complets. Un cours sans limite ne compte jamais comme complet. **Tout afficher**
revient aux jours de la semaine.

**Quand le cours est complet**, il y a une **Liste d'attente**. Chaque cours a la
sienne, sous ses élèves, et elle n'est pas liée à une période : la personne qui
attend y reste, que quelqu'un parte pendant cette période ou qu'il y ait une place
pour la suivante.

Dans les cours à deux, la moitié des places est pour les _leaders_ et l'autre
pour les _followers_ : un cours peut donc être complet pour un seul rôle. Dans
un cours de 20 places avec 10 followers et 8 leaders, les followers peuvent
rejoindre la liste d'attente alors qu'il reste des places pour les leaders. Si
le nombre est impair, la place en plus va à l'un ou l'autre rôle. Les cours sans
rôles sont complets quand ils atteignent leur limite.

- Les élèves s'y mettent depuis **Mes cours**, avec **Attendre une place dans un
  cours complet**. **Ajouter à la liste d'attente** le fait pour eux, même dans un
  cours qui a de la place : par exemple, s'il y a déjà un leader de trop.
- Quand une place se libère, **À surveiller**, dans Aujourd'hui, le dit, avec le
  nombre de personnes qui attendent, et vous mène au cours. Personne ne reçoit la
  place automatiquement.
- C'est vous qui choisissez à qui elle va. La liste va de la première personne
  arrivée à la dernière, avec son rôle et le jour où elle s'y est mise. **Donner
  une place** l'inscrit à partir de la prochaine date du cours, dans la période que
  vous choisissez, et la retire de la liste. Avec **Prévenir l'élève** coché, nous
  lui disons qu'une place l'attend, et quand et où le cours a lieu.
- Pour la période suivante, les élèves qui sont dans le cours jusqu'à la fin de
  celle-ci gardent leur place, sauf si vous les avez marqués **Arrête** dans
  **Changement de période** ou s'ils sont seulement dans d'autres cours de la nouvelle
  période. La liste dit combien de places leur sont gardées.
- Une place donnée pour la période suivante ne dit rien des autres cours de
  l'élève : indiquez dans **Changement de période** s'il continue, comme pour
  tous les autres. Si le nouveau cours remplace celui qu'il avait, choisissez
  **Arrête** : la place reste.
- **Retirer de la liste** (la croix) ne prévient personne. Inscrire quelqu'un au
  cours d'une autre façon le retire aussi de la liste.

Au-dessus des cours, **Seulement avec une liste d'attente** garde ceux que
quelqu'un attend. Un cours sans limite n'est jamais complet : les élèves ne
peuvent donc pas rejoindre sa liste, et rien ne signale qu'il a une place.

Si vous préférez choisir vous-même qui va sur les listes, désactivez **Les élèves
peuvent rejoindre les listes d'attente** dans **Paramètres > Règles de l'école**.
C'est alors toujours vous qui ajoutez les personnes. Celles qui sont déjà sur une liste y
restent et peuvent encore la quitter.

Chaque inscription a un premier et un dernier jour qui, par défaut, sont ceux de
la période. Une personne qui arrive en cours de route commence le jour où vous
l'ajoutez (ou au cours suivant si celui du jour a déjà commencé). Une personne
que vous retirez quitte le cours à partir de sa prochaine date, et les dates
passées gardent la liste qu'elles avaient. Changer le rôle d'un élève en cours
de période marche de la même façon. Cliquez sur le bouton du calendrier d'une
inscription (**Dates dans le cours**) pour les changer à la main. Le rôle, les
dates et le mode de paiement se changent aussi sur la page de l'élève, dans
chaque cours. Quand vous inscrivez quelqu'un, le rôle proposé est celui qu'il
danse d'habitude ; si on ne le connaît pas, vous le choisissez.

**Changer quelqu'un de cours.** Pour faire passer une personne d'un cours à un
autre, cliquez sur **Changer de cours** (les deux flèches) dans ce cours, sur sa
page, et choisissez le nouveau. Elle quitte l'un et rejoint l'autre à partir de
la prochaine date de chacun, avec le même mode de paiement. Si elle est aussi
dans l'ancien cours lors de périodes suivantes, elle y change également, sauf si
vous décochez la case. Son partenaire reste où il était. Avec **Prévenir
l'élève** coché, l'élève reçoit le nouveau cours, le jour,
l'heure, la salle et sa première date.

Quand la période a plusieurs modes de paiement, chaque élève de la liste montre
le sien sous son nom (**Par trimestre**, par exemple) et vous pouvez le changer
là. Chaque mode de paiement montre ce que coûte ce cours. En inscrivant depuis
la page d'un élève, vous le choisissez dans **Paiement** ; une personne ajoutée
depuis la liste du cours commence avec celui de la période par défaut. En
copiant depuis une autre période, chaque élève garde le sien si la nouvelle
période le propose.

**Couples.** Dans les cours à deux, vous pouvez inscrire deux personnes ensemble
ou associer deux personnes déjà inscrites. Cela ne vaut que pour un cours : le
même élève peut avoir un autre partenaire dans un autre cours, ou y aller seul.

- Pour ajouter les deux à la fois, cliquez sur **Avec partenaire** sous le champ
  de recherche et choisissez la deuxième personne. Sur la page d'un élève,
  **Partenaire (facultatif)** fait la même chose.
- Pour associer une personne déjà dans le cours, cliquez sur le bouton avec deux
  personnes sur sa ligne. Si le partenaire n'est pas encore dans le cours, il
  est inscrit aussi.
- Chacun montre **Avec** et le nom de son partenaire. Cliquez dessus, ou sur le
  bouton avec deux personnes, pour **Échanger leurs rôles** ou les **Séparer** ;
  séparés, les deux restent dans le cours.
- Deux partenaires ne peuvent pas être tous les deux leaders ou tous les deux
  followers. Si vous changez le rôle de l'un, l'application propose d'échanger
  les deux.
- Quand vous retirez l'un, cochez la case pour retirer aussi son partenaire.
  Sinon, le partenaire reste, seul, et il est prévenu.
- Les changements comptent à partir de la prochaine date du cours ; les dates
  déjà passées gardent les couples qu'elles avaient. **Copier d'une autre
  période** garde un couple quand les deux continuent.

Chacun garde sa propre inscription : ses dates, son mode de paiement, ses
absences et ses rattrapages. Pour savoir ce que paie un couple, voyez les
couples dans École.

**Demandes de partenaire.** Les élèves peuvent demander eux-mêmes un partenaire,
depuis **Mes cours**, avec son e-mail. Le partenaire dit oui ou non dans
l'application, puis c'est à vous de décider : les demandes sont dans
**Aujourd'hui**, sous **À surveiller**, et en haut d'**Inscriptions**.
**Approuver** les associe et inscrit celui qui n'est pas encore dans le cours,
et les deux sont prévenus ; **Refuser** vous demande de confirmer, puis leur dit
que l'école n'a pas approuvé le couple. Tant que le partenaire n'a pas répondu,
le bouton dit **Approuver sans sa réponse** et vous demande de confirmer :
utilisez-le si on vous l'a dit en personne. Quand aucun élève n'a cet e-mail,
vous seul le voyez ; l'élève qui a fait la demande n'est prévenu que si vous la
refusez. Tant que vous n'avez pas approuvé, la personne qui a dit oui peut
changer pour non, et celle qui a demandé peut retirer sa demande : l'autre est
prévenu, y compris quand la réponse est non. Si quelqu'un quitte le cours, ce
qu'il y avait demandé est retiré. Si la période se termine avant, la demande
expire et l'élève qui l'a faite le voit sur son accueil.

Si vous préférez associer vous-même les partenaires, désactivez **Les élèves
peuvent choisir leur partenaire** dans **Paramètres > Règles de l'école**. Les
élèves ne peuvent plus faire de demande, et vous associez les couples comme
ci-dessus. Les demandes déjà envoyées peuvent encore recevoir une réponse et
être approuvées.

**Tableau d'annonces.** Dans leur menu, les élèves peuvent chercher avec qui
s'inscrire à un cours, ou des personnes avec qui pratiquer en dehors des cours :
une seule, plusieurs, ou d'autres couples s'ils ont déjà un ou une partenaire,
dans les styles en couple comme en solo. Une annonce se fait seulement en
choisissant des options (le cours, ou le style, le niveau, les jours, les moments
et l'objectif, par exemple créer une chorégraphie) : personne ne peut écrire de
message et vous n'avez rien à surveiller. Les autres voient un prénom et ce qui a
été choisi. Quand quelqu'un clique sur **Ça m'intéresse**, l'auteur de l'annonce
reçoit son nom et répond oui ou non, à autant de personnes qu'il le souhaite.
Avec un oui, la personne intéressée reçoit l'adresse e-mail de l'auteur et ils
s'organisent entre eux ; sinon, personne ne reçoit d'adresse. Le tableau
n'inscrit personne : quand deux élèves se sont décidés, ils vous le disent. Les
annonces pour un cours disparaissent à la fin de sa période, et celles pour
pratiquer au bout de 60 jours. Pour vous passer du tableau, désactivez **Les
élèves peuvent utiliser le tableau d'annonces** dans **Paramètres > Règles de
l'école**.

**Changement de période.** Le bouton de ce nom, ici et dans **École >
Périodes**, ouvre un guide pour passer de la période qui se termine à la
suivante. **À surveiller**, dans Aujourd'hui, y mène dès quatre semaines avant
la fin (dès le milieu de la période, pour les plus courtes) et jusqu'à une
semaine après le début de la nouvelle, tant qu'il reste quelque chose à faire.
Il a quatre étapes ; celles qui sont faites se replient en une ligne avec une
coche, et vous pouvez rouvrir n'importe laquelle :

1. **La nouvelle période.** Créez-la ici si elle n'existe pas encore. Elle
   commence avec les prix et les élèves par cours de la précédente.
2. **Qui continue ?** Marquez chaque élève **Continue** ou **Arrête** d'après ce
   qu'il vous dit ; cliquez à nouveau pour enlever la marque. Une personne déjà
   inscrite à un cours de la nouvelle période compte comme continuant, sauf si
   cette place vient d'une liste d'attente et qu'il lui reste d'autres cours à
   renouveler. **Envoyer
   un rappel** écrit à ceux qui n'ont pas de réponse, et chacun montre le jour
   de son dernier rappel. Une personne marquée comme arrêtant n'en reçoit plus.
   Les élèves ne voient rien de tout cela.
3. **Inscrire ceux qui continuent.** Un seul clic inscrit tous ceux qui sont
   marqués et pas encore dans la nouvelle période : mêmes cours, même rôle, même
   partenaire et même mode de paiement. L'application dit avant quels cours
   dépasseraient leur limite, et de combien. Si le cours de quelqu'un n'est plus
   donné, il faut l'inscrire à un autre à la main. Si quelqu'un n'a pas pu être
   inscrit, par exemple parce que deux de ses cours sont maintenant à la même
   heure, l'application l'indique avec la raison.
4. **Vérifier les cours.** Ceux où il manque un rôle, ceux de moins de 4 élèves
   ou avec plus d'élèves que leur limite, et les demandes de
   partenaire en attente, chacun avec un lien pour y aller. Et aussi qui a rejoint
   un autre cours après son inscription dans la nouvelle période : ce cours n'y
   figure pas tant que vous n'y inscrivez pas l'élève.

Pour copier les inscriptions d'une période sans utiliser ces marques, choisissez
la nouvelle et utilisez **Copier d'une autre période**. Vous voyez les élèves
actifs qui étaient encore dans un cours à la fin de la période précédente, avec
leurs cours et une case chacun, et seuls ceux que vous cochez sont inscrits.
Quand la nouvelle période est vide, tout le monde est coché au départ. Quand des
personnes se sont déjà inscrites, celles qui n'y sont pas encore sont listées à
part et décochées, pour ne pas inscrire quelqu'un qui n'a pas confirmé. Dans une
période déjà commencée, ils entrent à partir de la prochaine date de chaque
cours. Ceux qui n'ont pas pu être inscrits, par exemple parce que deux de leurs
cours sont maintenant à la même heure, sont listés avec la raison. Ajustez
ensuite les arrivées et les départs.

## Absences et rattrapages

Les élèves préviennent depuis leur calendrier avec **Je ne peux pas venir**.
S'ils préviennent à temps, ils gagnent un **rattrapage**. Choisissez le délai
dans **Paramètres > Règles de l'école** (**Délai pour avoir un rattrapage**, de
2 à 24 heures avant le cours).

- Une absence signalée à temps peut être retirée jusqu'à la fin du délai. Une
  fois son rattrapage marqué comme utilisé, vous seul pouvez la supprimer. Il en
  va de même si l'élève a utilisé un rattrapage avant de le gagner : sa
  prochaine absence signalée à temps le compense, et l'application le lui dit
  avant.
- Une absence signalée hors délai est enregistrée mais ne donne pas de
  rattrapage.
- Vous pouvez enregistrer ou supprimer une absence à tout moment dans la liste
  des participants d'une date de cours, avec **Noter une absence** et
  **Supprimer l'absence** (par exemple quand un élève vous téléphone). L'application
  vous demande d'abord confirmation si l'élève a signalé l'absence de son côté,
  si son rattrapage est déjà utilisé, si quelqu'un a pris sa place, ou si elle ne
  pourrait plus être notée telle quelle : elle était à temps et compterait
  maintenant comme tardive, ou le cours est annulé.
- Avant un cours, les professeurs peuvent noter l'absence d'un élève qui les
  prévient en personne. Elle compte comme si l'élève avait prévenu à ce
  moment-là.
- Avec **Je serai absent**, un élève choisit deux dates et prévient en une fois
  pour tous ses cours entre les deux. Il voit lesquels sont à temps et peut en
  décocher. Ce sont des absences ordinaires, qui comptent dans le maximum par
  période. Pour une blessure ou un long voyage, une pause convient mieux en
  général.

**Quand quelqu'un a un partenaire dans ce cours**, le partenaire est prévenu et
le voit dans l'application, et il l'est à nouveau si l'absence
est retirée. Le partenaire est toujours attendu, et signale sa propre absence
s'il préfère ne pas venir. Pour une pause, il apprend les dates mais jamais la
raison, et il est prévenu à nouveau si les dates changent ou si la pause est
supprimée. Marquer les absents ne prévient personne.

L'application tient le compte des rattrapages gagnés et utilisés. Quand un élève
en utilise un (par exemple en venant à un autre cours), vous le marquez comme
utilisé sur la page de l'élève, avec la date (jusqu'à la fin de la dernière
période que vous avez créée) et une note. Une marque peut être annulée. Les
élèves voient leurs rattrapages mais ne peuvent pas les marquer. La façon de
rattraper dépend de l'école.

Quand l'école annule un cours, à la main ou par un congé, personne ne le manque :
une absence signalée à temps pour ce cours n'est plus un rattrapage. La liste des
rattrapages l'explique, avec le cours et la raison, jusqu'à un mois après.

**Délai pour utiliser un rattrapage**, dans **Paramètres > Règles de l'école**,
fixe combien de temps dure un rattrapage, compté à partir du cours manqué (de 1
à 12 semaines). Il est désactivé (**Sans limite**) tant que vous ne choisissez
rien. Un rattrapage non utilisé dans ce délai est perdu. Les élèves voient la
règle, le dernier jour de chaque rattrapage et, quand il reste moins de deux
jours, un avertissement pour parler avec l'école.

**Nombre maximum d'absences par période**, dans **Paramètres > Règles de
l'école**, limite combien d'absences un élève peut signaler dans une période,
tous cours confondus. Il est désactivé (**Sans limite**) tant que vous ne
choisissez pas de nombre. Les élèves qui l'atteignent voient pourquoi ils ne
peuvent plus prévenir ; vous pouvez toujours enregistrer des absences vous-même.

## Places libres

Dans les cours à deux, une fois le délai pour prévenir passé, si un cours a
moins de _leaders_ que de _followers_ (ou l'inverse), des **places libres**
s'ouvrent pour le rôle qui manque. Les élèves de la même discipline, à ce niveau
ou à un niveau supérieur, qui dansent ce rôle dans l'un de leurs cours et ne
sont pas en pause, peuvent les voir. Le premier qui prend une place l'obtient,
et peut la libérer si ses plans changent.

- Activez-les ou désactivez-les pour toute l'école dans **Paramètres > Règles
  de l'école**.
- Vous y choisissez aussi à partir de combien elles sont proposées : avec **2
  leaders ou followers**, un cours où il ne manque qu'une personne n'ouvre rien
  et personne n'est prévenu, mais vous voyez toujours qui manque et pouvez
  ajouter quelqu'un. Une fois la première prise, les autres restent ouvertes.
- Bloquez-les pour un cours (dans le formulaire du cours hebdomadaire) ou pour
  une date (dans le menu **Plus** de la date).
- Sur la page de la date, la personne qui prend une place est mise en évidence
  avec l'étiquette **Place libre** à côté des élèves du même rôle, avec son
  niveau (et s'il est supérieur à celui du cours). Vous pouvez y libérer sa
  place. **Aujourd'hui** la montre aussi sur la carte de chaque cours.
- La personne qui prend une place compte parmi les présents : avec 12 inscrits,
  un absent et une place prise, vous lisez **12/12**, et que l'un d'eux est sur
  une place libre. Dans le calendrier de la semaine, un éclair à côté du chiffre
  le signale. Si les places libres amènent plus de monde qu'il n'y a d'inscrits,
  vous voyez seulement combien de personnes viennent.
- Les élèves peuvent demander, cours par cours ou pour tous à la fois, à être
  **prévenus quand une place s'ouvre** dans un cours où ils pourraient aller (sous
  **Places libres** ; désactivé par défaut) : par une notification sur leur
  téléphone, par e-mail ou les deux. Ces nouvelles ont besoin de la tâche planifiée
  décrite dans le guide d'installation. Ceux qui arrivent trop tard apprennent que
  la place n'est plus libre.
- L'école d'exemple comprend un cours qui commence dans quelques heures avec des
  places libres et une déjà prise, pour que vous voyiez comment cela marche.

## Aujourd'hui

C'est le premier écran après la connexion. Sur un téléphone, il suit cet ordre :

- **À surveiller** : les cours dont le professeur ne peut pas venir, ceux où il
  manque un rôle ou dont des élèves n'en ont pas, les absences signalées hors
  délai, les places libres que personne n'a prises, les cours avec une place que
  quelqu'un attend sur la liste d'attente, les invitations en attente et
  l'e-mail non configuré. Chaque cours prend une ligne, ceux du jour d'abord, et
  **Tout afficher** montre les autres. Cliquez sur une ligne pour aller régler la
  question. Quand il n'y a rien, l'écran le dit.
- **Demandes de partenaire**, quand il y en a : approuvez-les ou refusez-les sur
  place. Voir **Demandes de partenaire** dans Inscriptions.
- **Aujourd'hui** : une carte par cours avec le nombre de présents, l'équilibre
  entre _leaders_ et _followers_, son état et qui prend les places libres. Une
  fois le cours terminé, la carte le dit, avec le nombre de personnes venues.
- **En train de décrocher** : les élèves qui risquent d'arrêter, avec la raison
  de chacun : ils ont manqué leurs 3 derniers cours ou plus, ils sont venus à
  beaucoup moins de cours au cours des 4 dernières semaines que des 4
  précédentes, ils ne sont pas encore dans la prochaine période alors qu'elle
  commence dans moins de 14 jours (dès qu'un quart des élèves y est), ou ils
  étaient dans la période précédente et pas dans celle-ci. Écrivez-leur ou
  appelez-les depuis cet endroit ; **J'ai pris contact** les retire de la liste
  pendant un mois, et **Annuler**, dans le message qui suit, les y remet. Les élèves en pause n'y figurent pas, ni, pour leur absence
  de la prochaine période, ceux qui ont une réponse dans **Changement de
  période**.
- **Prochains jours** : les sept jours suivants, une ligne par cours ; un congé
  prend une seule ligne.

Cliquez sur un cours pour ouvrir sa page.

## Statistiques

Les statistiques ont deux onglets : **Présence** et **Revenus**.

Choisissez une période pour voir la présence, les absences (à temps et hors
délai) et les places libres prises. Le graphique **Présence par semaine** montre
comment se passe la période, avec les places libres prises chaque semaine sous
forme de barres ; passez le pointeur sur un point pour voir les chiffres.

En dessous, toutes les listes sont le même genre de tableau : la présence par
cours (la plus faible d'abord, avec son jour et son heure), **Présence des
élèves** (ceux qui ont le plus d'absences d'abord, avec les places libres que
chacun a prises) et **Élèves inscrits par période** qui, pour les cours à deux,
compte aussi les leaders et les followers de cette période (et ceux qui dansent
les deux). Dans chaque tableau :

- La colonne **#** est le classement. Les élèves à égalité partagent le même
  numéro (1, 2, 2, 4).
- Cliquez sur l'en-tête d'une colonne pour trier ; cliquez à nouveau pour
  inverser l'ordre.
- Chaque cours, élève et date est un lien : un cours ouvre ses statistiques, un
  élève les siennes et une date cette date de cours.
- La liste des élèves montre les dix premiers ; **Tout afficher** les montre
  tous, avec leur présence.
- **Télécharger en CSV** vous donne les données à ouvrir dans Excel ou un
  programme semblable.

Les statistiques d'un cours montrent la période date par date, chaque élève
inscrit avec sa propre présence, et qui est venu d'autres cours prendre des
places libres.

Une fois qu'une date de cours a commencé, sa page ajoute **Bilan du cours** : sa
présence à côté de la moyenne du cours pour la période et son rang parmi les
dates de la période, les absences à temps et hors délai, les leaders et les
followers venus, les places libres ouvertes, prises et restées vides, et un
petit graphique des dates de la période où celle-ci est marquée : cliquez sur
une autre pour l'ouvrir. **Date précédente** et **Date suivante**, en haut,
parcourent aussi le cours.

L'onglet **Statistiques** de l'élève a le même graphique par semaine, avec les
places libres qu'il a prises sous forme de barres.

**Revenus** montre ce que les élèves devraient payer sur une année, d'après les
prix de chaque période et les personnes inscrites. L'application n'encaisse
aucun paiement : c'est une prévision pour vous organiser, pas de la
comptabilité.

- En haut : le total attendu de l'année, la moyenne par mois et ce mois-ci.
- **Revenus par mois** : chaque prix compte dans le mois qu'il couvre. Un prix
  pour la période ou par trimestre est réparti sur ses jours, et compte donc
  dans chacun de ses mois ; un prix par cours compte dans le mois de chaque
  date, sans les dates où l'élève est en pause.
  Une personne qui arrive ou part en cours de période paie la partie où
  elle est inscrite. Au-dessus, une ligne avec sa propre échelle montre les
  élèves inscrits chaque mois, pour voir si les revenus suivent les élèves ou
  les prix. Chaque barre est divisée par discipline, avec une couleur chacune ;
  passez le pointeur pour voir le montant de chaque discipline.
- **Par discipline** classe les disciplines selon ce qu'elles rapportent dans
  l'année, pour voir laquelle est la plus rentable.
- Dans une période qui n'a pas commencé, ce qui est **confirmé** (les élèves déjà
  inscrits) et ce qui n'est **pas encore confirmé** sont toujours séparés. Pas
  encore confirmés : les élèves de la période précédente qui ne se sont pas
  réinscrits, comptés comme s'ils gardaient leur cours. Ils sont hachurés
  au-dessus des barres, avec une ligne en pointillé au-dessus de celle des élèves,
  et ont leur propre colonne dans les tableaux. Quand ils se réinscrivent, ils
  passent dans le confirmé ; ceux que vous marquez **Arrête** dans **Changement
  de période** ne comptent pas. Une fois la période commencée, seules les
  personnes inscrites comptent.
- En dessous : les revenus par période et par cours (celui qui rapporte le plus
  d'abord). Chaque période montre ses prix, combien d'élèves utilisent chaque
  mode de paiement, combien il y a de couples, ses élèves et leurs
  inscriptions : un élève qui suit trois cours compte pour 1 élève et 3
  inscriptions.
  Tant qu'une seule personne d'un couple s'est réinscrite, les deux comptent au
  prix pour deux, jusqu'à ce que vous marquiez que l'autre ne continue pas. Un avis
  signale les inscriptions dans des périodes sans prix, qui ne sont pas
  comptées.
- Chaque élève compte selon son mode de paiement : une personne qui paie le
  trimestre en une fois compte à ce prix, réparti sur les mois du trimestre.
- Les **visiteurs** comptent comme un revenu confirmé le jour de leur visite.
  Chaque période indique combien sont venus et ce qu'ils rapportent, et chaque
  cours combien ; ils ne font pas partie de ses élèves. Un avis signale ceux qui
  n'ont pas de prix.
- **Élèves qui rapportent le plus** : les dix qui devraient payer le plus dans
  l'année ou dans la période choisie (une période compte en entier, même ses
  jours dans une autre année), avec leurs inscriptions et leur présence. Dans un
  couple, chacun compte pour la moitié. **Pourrait arrêter** signale qui semble
  décrocher en ce moment, et pourquoi. **Donner un badge** (l'étoile) remet un des badges de
  l'école ; l'élève voit le badge et votre note, jamais cette liste ni ce qu'il
  rapporte. Seuls les responsables la voient, pas les professeurs.
- **Télécharger en CSV** donne les mois et les cours de l'année.

## Progrès et badges

Chaque élève a une page **Progrès**, comme celle d'une application de sport, en
deux parties. Le panneau sombre du haut correspond à la durée choisie (cette
période, cette année ou depuis le début) : combien de cours il a dansés, son
temps sur la piste, quels styles et quels rôles il danse et, pour une période,
la précédente à côté. En dessous se trouve **Votre parcours**, qui ne change pas
avec ce choix : un calendrier des 12 dernières semaines et les cours par semaine
(chaque style avec sa couleur et son nom à côté), **Mes niveaux** et ses
records. La page parle toujours de ce qui a été dansé, jamais de ce qui a été
manqué. Elle est toujours là, même avec les réussites désactivées.

**Mes niveaux** dit à chaque élève où il en est dans chaque style et, pour les
danses à deux, dans chaque rôle séparément : on peut être avancé comme leader et
débuter comme follower. Chaque rôle montre les niveaux du style comme un
escalier rempli jusqu'au sien, depuis quand il y est et les niveaux précédents.
Le niveau vient des cours où vous l'avez inscrit : pour chaque rôle, c'est le
plus élevé de ses cours actuels, et une personne qui danse **les deux rôles**
dans un cours compte dans les deux. Un style qu'il ne danse plus reste affiché,
avec le niveau le plus élevé atteint et la mention **Pas dansé en ce moment**.
Les places libres prises dans un autre niveau ne comptent pas. Il le voit aussi,
en résumé, dans **Mon profil**.

Les **réussites** ajoutent des badges que les élèves gagnent par eux-mêmes. Il
n'y a ni points ni classements : personne n'est comparé à personne, et seuls
l'élève et l'école voient les badges. Il y a six groupes :

- **Assiduité** : cours dansés (1, 10, 25, 50, 100, 250 et 500) et périodes bien
  suivies (danser 9 cours sur 10 dans une période de 8 cours ou plus).
- **Régularité** : semaines d'affilée à danser (4, 8, 12, 26 et 52) et mois
  complets.
- **Esprit d'équipe** : prendre des places libres, toujours prévenir à temps
  pendant une période, et rattraper des cours.
- **Découverte** : un deuxième et un troisième style, danser comme leader et
  comme follower, et quelques badges surprises qui ne sont pas annoncés.
- **Progression** : commencer un niveau supérieur dans un style.
- **Fidélité** : périodes et années à l'école.

**Prévenir à temps ne coûte jamais rien.** Une semaine sans cours (congés, entre
deux périodes) ne compte pas. Une semaine manquée en ayant prévenu à temps met
la série **en pause** : elle n'avance pas et ne s'arrête pas, jusqu'à trois
semaines de ce type d'affilée. Seul le fait de manquer sans prévenir, ou de
prévenir trop tard, y met fin. Prendre une place libre ou utiliser un rattrapage
cette semaine-là la sauve, et un cours manqué en ayant prévenu à temps puis
rattrapé dans le même mois ou la même période compte comme dansé pour le mois
complet et la période bien suivie.

Les badges ne sont jamais retirés, même si une absence est corrigée plus tard.
La première fois qu'un élève ouvre l'application, il reçoit d'un coup ceux qu'il
avait déjà gagnés, avec leurs vraies dates. Aucun e-mail ni rappel n'est
envoyé : la célébration s'affiche dans l'application, une seule fois.

Ce que vous décidez :

- **Paramètres > Règles de l'école > Réussites et badges** : un interrupteur
  pour tout et un par groupe. Le désactiver retire aux élèves tout ce qui
  concerne les réussites ; ce qu'ils ont gagné est conservé et revient si vous
  le réactivez.
- **École > Badges** : les badges propres à l'école, que vous donnez (élève du
  mois, équipe du festival…). Choisissez un nom, une description, une image et
  une couleur, et donnez-le à un élève ou à tout un cours, avec quelques mots si
  vous voulez. **Retirer** l'enlève à quelqu'un ; supprimer le badge l'enlève à
  tout le monde. En haut, vous voyez combien d'élèves ont gagné un badge en 30
  jours et combien en sont à 4 semaines d'affilée ou plus.
- **La page d'un élève > Badges** : ses badges et sa série, et **Donner un
  badge**.

Chaque élève peut désactiver **Afficher les réussites** dans **Mon profil** s'il
préfère s'en passer ; vous voyez toujours ses badges.

## Défis et objectifs

Les **défis** (dans **École > Défis**) sont des buts que toute l'école, ou un
cours, atteint ensemble, comme « 1 000 cours ensemble en janvier ». Choisissez
un nom, le nombre de cours à danser ensemble, les dates et qui participe. Les
cours dansés, les places libres prises et, pour toute l'école, les rattrapages
utilisés comptent tous. Les élèves voient le total et leur propre part sur leur
accueil et leur page Progrès, d'une semaine avant le début à deux semaines après
la fin. Personne n'est classé.

Sur sa page **Progrès**, chaque élève peut se fixer un **objectif** pour la
période (combien de cours il veut danser) ; l'anneau se remplit alors vers ce
but. Lui seul le voit.

Vers la fin de chaque période (de deux semaines avant à un mois après), son
accueil lui propose **son bilan en image** : une image aux couleurs de l'école
avec ses cours, son temps sur la piste, son style préféré, sa plus longue série
et ses badges, à partager ou à garder. Elle est dessinée sur son téléphone :
rien n'est envoyé nulle part.

## Événements

**Événements** sert à tout ce qui sort des cours hebdomadaires : soirées
dansantes, fêtes, pratiques, stages, festivals, cours ouverts, conférences et
spectacles. Les élèves et les professeurs les voient dans leur propre section
**Événements**, et les prochains sur leur accueil.

**Ajouter un événement** ouvre une page avec le formulaire à gauche et, à
droite, la carte que verront les élèves. Un événement a :

- un **nom**, un **type** (il donne l'icône et la couleur), une **phrase
  courte** et une **description** (les adresses web qu'elle contient deviennent
  des liens) ;
- une **affiche** : n'importe quelle image PNG, JPEG ou WebP, même une photo
  prise au téléphone ; elle est réduite sur votre ordinateur avant l'envoi. Sans
  affiche, la carte montre la couleur et l'icône du type ;
- ses **dates** : un jour, plusieurs jours ou des jours qui se suivent, comme un
  week-end de festival (**Dernier jour**), chacun avec des horaires facultatifs
  (la fin peut être après minuit, jusqu'à 12 heures plus tard ; si cela dure
  plus longtemps, indiquez le dernier jour), une note comme « DJ invité », et
  **Cette date est annulée**. Sans dates, les élèves voient **Dates à
  annoncer**. **Répéter…** ajoute des dates chaque semaine, toutes les deux
  semaines ou chaque mois le même jour (le deuxième vendredi, le dernier
  dimanche…) jusqu'au jour que vous choisissez ; ce sont des dates ordinaires,
  que vous pouvez ensuite déplacer ou supprimer une par une ;
- le **lieu** : l'une des salles de l'école, ou un autre endroit avec son nom,
  son adresse et un lien vers une carte (sans lien, les élèves ont une recherche
  de l'adresse sur une carte) ;
- le **prix** tel que vous voulez qu'il s'affiche (« 5 € en prévente, 8 € sur
  place »), **pour qui** c'est et **avec** qui (DJ, groupe, professeurs) ;
- le **lien d'inscription ou de billetterie** : votre propre formulaire ou page
  de billets. Les élèves s'inscrivent là ; le bouton dit **S'inscrire**,
  **Billets** ou **Plus d'infos**. Un autre lien avec son propre nom (un
  programme en PDF, une playlist) est facultatif.

Un nouvel événement est un **brouillon** que seuls les responsables voient.
**Publier** le montre aux élèves et aux professeurs ; **Annuler l'événement** le
laisse dans leur liste, marqué comme annulé ; **Publier à nouveau** le rétablit.
**Dupliquer** copie un événement (sans ses dates) dans un nouveau brouillon, et
**Supprimer** l'enlève pour tout le monde.

Pendant que vous remplissez les dates, la page prévient (sans vous bloquer)
quand une date tombe pendant un congé de l'école ou que la salle a un cours ou
un autre événement à cette heure-là.

Les élèves ne sont prévenus que si vous cochez **Prévenir les élèves** avant de
publier, d'annuler ou de changer les dates. Chaque élève peut
désactiver ces messages dans **Mon profil**.

Les événements apparaissent aussi dans le **Calendrier** (dans la salle que vous
regardez ; ceux qui ont lieu ailleurs, sous **Toutes les salles**), dans
**Aujourd'hui** et dans le **lien du calendrier** des élèves et des professeurs
(chacun peut les en exclure dans **Mon profil**). Publier, annuler et supprimer
des événements figure dans l'**Activité**. Les élèves voient les événements
passés pendant 30 jours après leur dernière date.

## Notes de cours

Les professeurs et les responsables peuvent écrire ce qui a été vu pendant un
cours, à sa date : les pas, la musique, ce qu'il faut travailler. Ouvrez la date
du cours (depuis **Calendrier** ou **Aujourd'hui**) une fois le cours commencé
et cliquez sur **Écrire des notes**. **Modifier les notes** permet de les
changer, et de les supprimer dans la même fenêtre. Les notes peuvent compter
jusqu'à 2 000 lettres ; si les vôtres dépassent, le formulaire dit de combien et
garde votre texte jusqu'à ce que vous le raccourcissiez. Si deux personnes
écrivent en même temps, l'application prévient la seconde au lieu de perdre le
texte de la première.

Les élèves de la liste du cours à cette date les lisent dans leur section
**Récaps**, y compris les absents, tout comme ceux qui avaient pris une place
libre. Il n'y a rien à activer, aucun e-mail n'est envoyé et les notes n'ont pas
de dernier jour.

## Vidéos récap

Les professeurs et les responsables peuvent ajouter une courte vidéo à une date
de cours une fois le cours terminé, avec ce qui a été vu. Les élèves de ce cours
la regardent dans leur section **Récaps**, pour réviser ou pour se mettre à jour
quand ils ont manqué le cours. C'est facultatif : activez-le dans **Paramètres >
Récaps** ; une date sans vidéo reste comme d'habitude.

Pour en ajouter une, ouvrez la date du cours (depuis **Calendrier** ou
**Aujourd'hui**) et cliquez sur **Ajouter une vidéo**. Choisissez une vidéo du
téléphone ou de l'ordinateur, ajoutez des notes si elles sont utiles (« Swingout en
partant de la position fermée, puis le nouveau tour ») et cliquez sur
**Publier**. L'application réduit la vidéo sur ce même téléphone ou ordinateur,
puis l'envoie : gardez la page ouverte jusqu'à la fin. Si la connexion est
coupée, l'envoi reprend là où il s'était arrêté. Une vidéo peut durer jusqu'à 5
minutes. Le même endroit montre ensuite la vidéo, avec **Remplacer la vidéo**
et **Supprimer la vidéo**. Si la date a des notes, elles restent quand la vidéo
disparaît.

- **Qui la regarde** : les élèves de la liste du cours à cette date, y compris
  ceux qui avaient prévenu ou étaient en pause, et ceux qui avaient pris une
  place libre. Les professeurs voient celles des cours qu'ils voient, et les
  responsables les voient toutes.
- **Combien de temps elle reste** : 60 jours après le cours, ou 30, 90 ou 180 si
  vous le choisissez. Elle est ensuite supprimée. Avec **Sans date
  d'expiration**, les vidéos restent jusqu'à ce que quelqu'un les supprime. Un
  changement vaut aussi pour les vidéos déjà présentes : si vous revenez à un
  nombre de jours, les plus anciennes sont supprimées.
- **Espace** : une vidéo de 3 minutes prend environ 60 Mo sur votre hébergement.
  Vous fixez la place que toutes peuvent occuper ; quand elle est pleine, on ne
  peut plus en ajouter, et rien n'est supprimé en avance.
- **Copies** : les copies de la base de données n'incluent pas les vidéos. Si
  vous restaurez une copie et qu'une vidéo n'existe plus, les élèves ne la
  voient pas ; vous, si, avec une marque, pour la remplacer ou la supprimer.
  Les vidéos ajoutées depuis cette copie sont gardées 30 jours : si vous
  restaurez la copie plus récente, elles réapparaissent.

**Les personnes filmées.** L'école doit avoir l'autorisation de toutes les
personnes qui apparaissent dans une vidéo. Le plus sûr est de ne filmer que les
professeurs. Fixez les règles avec vos professeurs avant d'activer cette
fonction, demandez les accords par écrit et faites très attention avec les
mineurs, dont les parents ou tuteurs doivent être d'accord. Il n'y a pas de
bouton pour télécharger, mais personne ne peut empêcher un élève d'enregistrer
son écran.

## Paramètres

Les paramètres ont six sections :

- **Règles de l'école** : nom, téléphone et e-mail pour les questions (visibles
  par les élèves et les professeurs connectés, et personne d'autre), fuseau
  horaire, langue par défaut, devise, délai pour avoir un rattrapage, nombre
  maximum d'absences par période, délai pour utiliser un rattrapage, places
  libres, si les élèves peuvent choisir leur partenaire, rejoindre les listes d'attente et utiliser le tableau d'annonces, les notifications sur le téléphone, qui peut ou doit
  utiliser la connexion en deux étapes, au bout de combien de temps les données
  des élèves partis sont supprimées (voir **Données personnelles**), et
  réussites (voir **Progrès et badges**). Si vous changez le fuseau horaire, les cours à venir
  gardent leur heure et ceux déjà donnés s'affichent à une autre : l'application
  vous prévient avant.
- **Récaps** : l'interrupteur des vidéos récap, combien de temps elles restent,
  l'espace qu'elles peuvent prendre et qu'elles prennent, et la liste des
  vidéos, de la plus lourde à la plus légère, pour en supprimer (voir **Vidéos
  récap**). Les désactiver les masque, sans les supprimer, et les notes de
  cours restent disponibles.
- **Apparence** : l'habillage de l'école (tout l'aspect : polices, couleurs et
  coins ; il ne change rien d'autre), le logo de l'école (PNG, JPEG ou WebP ; il
  est réduit automatiquement) et la couleur d'accent des boutons et des liens,
  ou les couleurs de l'habillage. Tout le monde les voit sur la page de
  connexion et dans le menu. Ce que vous choisissez s'essaie sur votre écran, et
  une barre en bas rappelle que c'est un **aperçu, non enregistré** : cliquez
  sur **Enregistrer** pour l'appliquer ou sur **Annuler** pour laisser comme
  avant. **Ajouter un habillage (ZIP)** installe d'autres habillages, autant que
  vous voulez, et la corbeille d'une carte supprime un de ceux que vous avez
  ajoutés. Le guide [Créer un habillage](skins.md) explique comment faire le
  vôtre. Désactivez **Chacun choisit clair ou sombre** pour fixer un seul mode
  pour toute l'école, responsables compris : clair, sombre ou comme l'appareil.
  Réactivez-le et chacun retrouve le mode qu'il avait choisi.
- **E-mail** : le compte e-mail, avec un bouton pour envoyer un e-mail de test,
  le nombre maximum d'e-mails par heure et par jour et la **Boîte d'envoi**. Les
  e-mails adressés à beaucoup de personnes (cours annulé, places libres,
  invitations de groupe) partent petit à petit, sans jamais dépasser ces
  limites, que les fournisseurs de messagerie fixent en général (le guide
  d'installation a un tableau). Si le fournisseur indique quand même que sa
  limite est atteinte, la boîte d'envoi se met en pause et réessaie toutes les
  heures ; rien n'est perdu entre-temps, sauf les avis devenus inutiles.
  **Essayer maintenant** met fin à la pause. La boîte d'envoi montre ceux qui attendent, ceux
  qui sont partis et ceux qui ont échoué, avec la réponse du serveur ;
  **Relancer les échecs** les remet dans la file. Les avis qui arriveraient
  après le début du cours ne sont pas envoyés (**Trop tard**).
- **Responsables** : les personnes qui gèrent l'école. Ajoutez-en une avec son
  nom, son e-mail et votre propre mot de passe, et elle reçoit une invitation ;
  désactivez celle qui part. **Supprimer les données personnelles** efface
  ensuite ce que l'école garde à son sujet (voir **Données personnelles**).
- **Système** : l'**État de l'installation** (l'application vérifie sa propre
  installation : HTTPS, fichiers privés, tâche planifiée, e-mail, SPF et DKIM de votre domaine, dossiers,
  fichiers secrets, copies de la base de données, espace disque, version de PHP et son extension zip, notifications que votre hébergement laisse sortir, et connexion en deux étapes des responsables, en
  vert quand tout va bien ; **Copier les informations de diagnostic** copie les
  versions et les dernières erreurs, sans données des élèves, pour les coller
  dans un e-mail à la personne qui vous aide), la version installée, les guides,
  le lien **Code source** (voir plus bas), **Forcer HTTPS**, les **copies de la
  base de données** (une est enregistrée chaque jour et avant chaque mise à
  jour ; vous pouvez en faire une autre, la télécharger ou la restaurer, à
  chaque fois avec votre mot de passe ; voir plus bas), l'**Activité**
  (connexions, mots de passe erronés et changements des copies, de l'e-mail, de
  HTTPS, des mots de passe et des responsables, avec l'adresse d'où ils
  viennent, gardés un an ; chaque responsable reçoit aussi un e-mail quand une
  copie est téléchargée, que le compte e-mail change ou qu'un responsable est
  ajouté ou réactivé) et, si vous l'avez
  chargée, l'école d'exemple.
  Un compte qui demande à l'application plus de 600 choses en une minute doit
  attendre la suivante, et l'Activité le dit en rouge : quelqu'un copie
  peut-être les données de l'école avec un programme. Personne n'approche de ce
  chiffre en utilisant l'application.

**Copies de la base de données.** L'application en enregistre une chaque jour
et avant chaque mise à jour. Elle garde les copies quotidiennes d'une semaine,
les cinq dernières des autres et celle d'avant la dernière mise à jour. Elles
sont sur le même hébergement que l'application : environ une fois par mois,
cliquez sur **Télécharger** sur la plus récente et gardez le fichier dans un
endroit privé, car il contient les données de tous les élèves. L'**État de
l'installation** passe à l'orange après 30 jours sans téléchargement, et au
rouge si la copie quotidienne ne se fait plus. Télécharger une copie, la
restaurer ou la supprimer demande votre mot de passe : un ordinateur resté
déverrouillé ne suffit pas. Le guide d'installation explique comment remonter
l'école chez un autre hébergeur à partir d'une copie.

**Nouvelles versions.** L'application n'installe jamais une nouvelle version
toute seule. Une fois par jour, elle vérifie s'il en existe une, et
**Paramètres > Système** prévient les responsables. Si votre école préfère s'en
passer, désactivez-y **Vérifier une fois par jour si une nouvelle version est
sortie** : l'application ne vérifie plus et ne prévient plus. Mieux vaut le
laisser activé, car les nouvelles versions corrigent aussi des failles de
sécurité. Pour en installer une, voyez **Passer à une nouvelle version** dans le
guide d'installation.

**Code source.** Twist and Click est un logiciel libre, sous licence MIT : votre
école peut l'utiliser, le modifier et le partager, sans devoir publier ses
modifications. La page de connexion et **Paramètres > Système** donnent un lien
vers son code ; sans adresse, le lien n'apparaît pas. Si vous, ou quelqu'un qui
vous aide, modifiez le code et que vous souhaitez partager votre version,
publiez-la (sur GitHub, par exemple) et écrivez son adresse dans **Paramètres >
Système > Code source**. Toute personne qui reçoit une copie du code doit aussi
recevoir la licence, le fichier `LICENSE`.

Chacun peut changer son nom, sa langue, son mot de passe et son thème (clair,
sombre ou comme l'appareil) dans **Mon profil** : sur un ordinateur, dans le
menu sous son nom en bas à gauche ; sur un téléphone, dans le menu en haut à
droite (les élèves et les responsables l'ont aussi sous **Plus**). Le thème n'y
figure pas quand l'école fixe un seul mode pour tout le monde.

L'application, ses e-mails et ces guides existent en espagnol, anglais, français
et allemand. Chacun utilise la langue qu'il choisit, et la langue par défaut
vaut pour ceux qui n'ont pas choisi.

La **connexion en deux étapes** (dans **Mon profil**) demande, après le mot de
passe, un code à 6 chiffres d'une application d'authentification sur le
téléphone (Google Authenticator, Microsoft Authenticator, 1Password…) : un mot
de passe volé ne suffit donc pas pour entrer. Elle est recommandée pour tous les
responsables, et l'**État de l'installation** prévient tant qu'un responsable ne
l'a pas activée. Pour en faire une règle, activez-la vous-même puis activez
**L'exiger des responsables** dans **Paramètres > Règles de l'école** : un
responsable qui ne l'a pas encore activée n'accède qu'à **Mon profil** tant
qu'il ne l'a pas fait, et aucun ne peut plus la désactiver. En l'activant, gardez les codes de récupération affichés :
chacun remplace une seule fois le code de l'application si le téléphone est
perdu. Si les deux sont perdus, voyez **J'ai perdu mon téléphone** dans le guide
d'installation. Après cinq codes incorrects, l'application n'en accepte plus
pendant un quart d'heure et prévient par e-mail la personne concernée : si ce
n'était pas elle, qu'elle change son mot de passe, ce qui lève aussi le blocage.

Les élèves et les professeurs ne l'ont pas au départ. Pour leur permettre de
l'utiliser, activez **L'autoriser pour les élèves** ou **L'autoriser pour les
professeurs** dans **Paramètres > Règles de l'école** ; ceux qui le veulent
l'activent alors dans **Mon profil**, et personne n'y est obligé. C'est un peu
contraignant : chacun a besoin d'une application sous la main pour se connecter,
et une personne qui change de téléphone sans avoir de codes de récupération
reste dehors jusqu'à ce que vous la désactiviez pour elle. Pour cela, cliquez
sur **Désactiver la connexion en deux étapes** sur la page de l'élève, ou à côté
du professeur dans **École > Professeurs** ; assurez-vous d'abord que c'est bien
cette personne qui le demande. Si vous cessez de l'autoriser, ceux qui l'ont
activée la gardent jusqu'à ce qu'eux, ou vous, la désactiviez.

## Données personnelles

L'école décide de ce qu'elle garde sur chacun et pendant combien de temps ;
l'application lui en donne les moyens. Sur chaque personne, elle enregistre son
nom, son e-mail et son téléphone, son rôle de danse, ses cours, ses présences,
ses absences, ses pauses, ses rattrapages et ses badges, ainsi que les demandes
de partenaire qu'elle a faites, les listes d'attente où elle se trouve, ses
annonces sur le tableau et celles qui l'ont intéressée. Tout se trouve dans la base de données de
l'école, sur son propre hébergement : rien ne part chez les auteurs de
l'application. Seules les notifications, si quelqu'un les active, passent par une
autre entreprise (voir plus bas).

- **Aucun détail médical.** Le motif d'une pause sert à l'école : un ou deux
  mots suffisent, comme « Blessure » ou « Voyage ».
- **Quelqu'un demande ce que l'école garde à son sujet.** Sa page le montre :
  coordonnées, cours, statistiques et historique.
- **Quelqu'un demande la suppression de ses données.** Désactivez cette personne
  (**Marquer comme parti** sur la page d'un élève, **Désactiver** à côté d'un
  professeur ou d'un responsable), cliquez sur **Supprimer les données
  personnelles** et saisissez votre mot de passe. Son nom, son e-mail, son
  téléphone, ses notes et ses demandes sont supprimés définitivement, et le
  compte ne pourra plus jamais servir. Les cours suivis et les présences restent
  dans les statistiques sous « Personne supprimée », dans la langue de la
  personne qui les lit. C'est irréversible.
- **Élèves partis depuis longtemps.** Dans **Paramètres > Règles de l'école >
  Données personnelles**, choisissez au bout de combien d'années l'application
  les supprime d'elle-même. C'est désactivé au départ. Le délai compte à partir
  de leur dernière période et du moment où ils ont été marqués comme partis, et
  ne touche jamais les professeurs ni les responsables.
- **Visiteurs d'un seul cours.** Seuls leur nom, leur rôle, la note et ce qu'ils
  paient sont gardés, à cette date de cours. Le nom et la note sont supprimés
  selon la même règle que les données des élèves partis, à compter du jour de
  leur visite ; la visite compte toujours, sans nom. **Retirer**, à la date du
  cours, supprime tout immédiatement.
- **Notifications sur le téléphone.** Elles sont désactivées tant que chacun ne les
  active pas dans son navigateur. Le navigateur donne alors à l'école une adresse
  auprès du service de son fabricant (Google, Apple, Mozilla ou Microsoft), que
  l'école garde avec le nom du navigateur (« Chrome · Android »). Chaque
  notification arrive par ce service, chiffrée : il ne peut pas la lire, mais il
  voit que votre école a envoyé quelque chose à ce téléphone, et quand. La liste
  de **Messages** est effacée au bout de 30 jours. Si vous avez
  une politique de confidentialité, mentionnez-le. **Paramètres > Règles de
  l'école** les désactive pour toute l'école.
- **Copies.** Une copie de la base de données faite auparavant contient encore
  ce qui a été supprimé, jusqu'à ce que de plus récentes la remplacent (une
  semaine pour les copies quotidiennes). Supprimez les copies plus anciennes
  dans **Paramètres > Système**, ainsi que celles que vous avez téléchargées, si
  tout doit disparaître tout de suite. Restaurer une copie plus ancienne ne fait
  pas revenir une personne supprimée.
- L'**Activité** note que les données de quelqu'un ont été supprimées, et par
  qui, mais pas de qui il s'agissait.

## Comment chacun est prévenu

Quand ce guide dit que quelqu'un est prévenu, il reçoit une notification sur son
téléphone ou son ordinateur, un e-mail ou les deux. Chacun le choisit dans **Mon
profil > Notifications**, pour chaque type de nouvelle :

- **Élèves** : les changements dans leurs cours, les places libres, leurs
  partenaires (avec les nouvelles du tableau d'annonces), les événements et
  les rappels d'inscription. Les nouvelles des
  partenaires et des événements peuvent aussi être désactivées.
- **Professeurs** : les changements dans les cours qu'ils donnent.
- **Responsables** : les professeurs qui ne peuvent pas venir, ou qui le peuvent
  finalement.

Tant que les notifications ne sont activées sur aucun appareil, tout arrive par
e-mail. Ensuite, les changements dans les cours et les professeurs absents
arrivent des deux façons, sauf si la personne en enlève une ; les places libres,
les partenaires et les événements, seulement par notification ; et les rappels,
par e-mail. Si un téléphone ne peut pas être joint, la nouvelle part par e-mail.

La cloche en haut ouvre **Messages**, avec tout ce qui a été annoncé à la personne
ces 30 derniers jours, par une voie ou par l'autre. Un point signale les nouveaux.
La note que vous écrivez en annulant ou en déplaçant un cours y est en entier : la
notification dit seulement qu'il y en a une, car n'importe qui peut lire un
téléphone verrouillé. Pour la même raison, elle ne donne que le prénom des
partenaires.

### Pour que tout le monde les utilise

Plus il y a de personnes qui activent les notifications, moins votre école envoie
d'e-mails et plus vite une place libre est prise. L'application le propose une fois
sur **Accueil**, et l'e-mail d'invitation des élèves et des professeurs en parle.
**Paramètres > Règles de l'école** dit combien de personnes les ont activées. Pour
l'expliquer en cours :

- **Sur Android** : ouvrir la page de l'école dans le navigateur, appuyer sur
  **Activer les notifications** sur Accueil ou dans **Mon profil**, et choisir
  **Autoriser**.
- **Sur un iPhone ou un iPad** (iOS 16.4 ou plus récent) : il faut d'abord mettre
  la page sur l'écran d'accueil. **Voir comment** le montre pas à pas : partager,
  **Sur l'écran d'accueil**, ouvrir l'application depuis là, se connecter et
  appuyer sur **Activer les notifications**.
- **Sur un ordinateur** : comme sur Android, avec Chrome, Edge, Firefox ou Safari.

Chaque appareil s'active séparément. **Envoyer un test**, dans **Mon profil**,
montre si cela fonctionne. La déconnexion les désactive sur cet appareil : à la
reconnexion, la cloche en haut est barrée, et la page qu'elle ouvre permet de les
réactiver. Si quelqu'un a appuyé sur **Bloquer** par erreur, il doit autoriser à
nouveau les notifications de cette page dans les réglages de son navigateur ou de
son téléphone.

## Ce que voient les professeurs

- **Accueil** : les cours du jour d'abord, avec **Marquer les absents** une fois
  qu'un cours a commencé, puis les 7 jours suivants et les 7 derniers jours.
- **Calendrier** : la semaine des cours qu'ils voient, avec qui vient. Les leurs
  ont un contour quand ils voient tout le calendrier.
- **Une date de cours** : qui vient, par rôle, et qui a prévenu, avec les noms
  seulement (ni e-mails ni téléphones) et le partenaire de chacun. Une fois le
  cours commencé, **Pas venu** marque un élève qui a manqué le cours sans
  prévenir : cela compte comme une absence hors délai (sans rattrapage) et
  apparaît comme **N'est pas venu, sans prévenir** quand vous regardez cette
  date. **Annuler** enlève une marque faite par erreur ; une absence signalée
  par l'élève ou par l'école reste. Avant le cours, **Noter une absence**
  enregistre qui leur a dit ne pas venir.
- **Ajouter un visiteur**, aux dates qu'ils voient : une personne qui vient à ce
  cours seulement. Ils peuvent retirer ceux qu'ils ont ajoutés ; vous pouvez
  retirer tout le monde.
- **Je ne peux pas donner ce cours**, sur leurs propres cours qui n'ont pas
  commencé : vous prévient, avec une note s'ils veulent. **Je peux finalement le
  donner** revient dessus, tant que vous n'avez choisi personne d'autre.
- **Notes de cours** : **Écrire des notes** sur un cours commencé, et aussi
  depuis **Accueil** le jour même (voir **Notes de cours**).
- **Vidéos récap**, si l'école les utilise : **Ajouter une vidéo** sur un cours
  terminé, et aussi depuis **Accueil** le jour même.
- **Événements** : les événements de l'école, en lecture seule, et les prochains
  sur l'accueil.
- **Mon profil** : un **lien du calendrier** avec les cours qu'ils donnent (et
  les événements de l'école, sauf s'ils les désactivent), pour le calendrier de
  leur téléphone ou de leur ordinateur, comment être prévenus quand l'un de
  leurs cours est annulé, change d'heure ou de salle ou est donné par quelqu'un
  d'autre, et le téléphone et l'e-mail de l'école.

## Ce que voient les élèves

- **Accueil** : leur prochain cours avec le bouton **Je ne peux pas venir** et
  le délai pour prévenir à temps, une bannière quand une place libre est
  disponible pour eux, leurs cours des 14 prochains jours (et le mois entier
  d'un seul geste ; ceux qui n'en veulent pas là peuvent les replier), leurs
  rattrapages et leurs cours. La première fois, une carte explique comment cela
  marche. Avec les réussites activées, aussi leurs semaines d'affilée, leurs
  badges et une célébration quand ils en gagnent un.
- **Partenaires** : avec un partenaire dans un cours, l'accueil montre qui, et
  le dit quand cette personne ne peut pas venir. Ils ne voient que le nom de
  leur partenaire et s'il vient. Dans **Mes cours**, **Ajouter mon partenaire**
  en demande un par e-mail, et les demandes des autres attendent un oui ou un
  non sur l'accueil. L'école a le dernier mot, et peut désactiver ces demandes.
- **Listes d'attente**, dans **Mes cours**, quand un cours est complet ou n'a plus de
  place pour un rôle : **Attendre une place dans un cours complet** les met sur sa liste et **Quitter la liste** les
  en retire. Ils ne voient ni qui d'autre attend, ni combien de personnes.
- **Tableau d'annonces** : là où ils cherchent avec qui s'inscrire, pratiquer
  ou créer une chorégraphie, en choisissant des options. Un point dans le menu et une carte sur
  l'accueil signalent que leur annonce intéresse quelqu'un. Quand quelqu'un leur
  dit oui, son adresse e-mail se trouve en haut du tableau, jusqu'à un mois après
  la fin de l'annonce.
- **Événements** : ce qui arrive, les événements dont les dates sont à annoncer
  et, repliés, ceux des 30 derniers jours. Un point dans le menu signale les
  nouveaux. Chaque événement a son affiche, ses dates, son lieu avec un lien
  vers une carte, son prix, le bouton d'inscription ou de billets de l'école et
  **Ajouter à mon calendrier**. Les trois prochains du mois à venir sont aussi
  sur l'accueil, et leurs dates dans la liste des 14 jours.
- **Récaps**, dès qu'il y en a : les vidéos et les notes de leurs cours passés,
  les plus récentes d'abord, avec un filtre par cours et un autre pour les cours
  manqués. Un point dans le menu signale les nouvelles, et **Accueil** montre
  celles des 7 derniers jours.
- **Places libres** : les places qu'ils peuvent prendre tout de suite et celles
  qu'ils ont prises ou que l'école leur a données pour un jour. Le nombre sur
  l'onglet dit combien il y en a. En dessous, ils choisissent les cours pour
  lesquels ils veulent être prévenus quand une place s'ouvre, et si c'est par
  notification, par e-mail ou les deux.
- **Je serai absent**, sur Accueil, Mes cours et Mes absences : une seule fois
  pour prévenir de toutes leurs absences entre deux dates.
- **Mes absences** : les rattrapages qui leur restent (avec leur dernier jour,
  s'ils expirent), ceux qu'ils ont utilisés, la limite d'absences de l'école
  s'il y en a une, les absences à venir et les passées par mois, marquées **À
  temps** ou **Hors délai**, avec un lien vers le récap quand il y en a un.
- **Progrès** : les cours dansés, leur calendrier d'activité, leurs styles,
  **Mes niveaux** (leur niveau dans chaque style et chaque rôle) et leurs
  records, chaque badge avec ce qui manque pour le suivant (voir **Progrès et
  badges**), leur objectif de la période et les défis de l'école (voir **Défis
  et objectifs**).
- **Mon profil** : **Mes niveaux**, leurs badges (ils en choisissent jusqu'à 5 à
  montrer en premier) et l'interrupteur **Afficher les réussites**, et un **lien
  du calendrier** pour ajouter leurs cours au calendrier du téléphone ou de
  l'ordinateur (sur Android, il s'ajoute depuis un ordinateur, et la carte
  explique comment). Il se met à jour tout seul ; **Nouveau lien** le remplace s'il a
  été partagé par erreur. Ils y choisissent aussi si le lien contient les
  événements. **Notifications** les active ou les désactive sur ce téléphone ou cet
  ordinateur, montre leurs autres appareils, envoie un test et permet de
  choisir comment être prévenu de chaque chose (voir **Comment chacun est
  prévenu**). **Contacter l'école** montre le
  téléphone et l'e-mail que vous avez mis dans Paramètres.

Sur un téléphone, la barre du bas contient **Accueil**, **Cours**, **Places** et
**Progrès** ; **Événements**, **Récaps**, **Mes absences**, **Mon profil** et
**Contacter l'école** sont sous **Plus**.

L'application marche sur téléphone dans le navigateur, sans rien télécharger
depuis une boutique d'applications. Pour l'avoir à côté des autres applications,
on appuie sur **Installer l'application**, dans le menu des initiales, en haut,
ou sous **Plus**. Sur Android, le navigateur pose en général la question et fait
le reste ; sur un iPhone, et dans certains navigateurs Android, l'application
montre les étapes. L'**Accueil** le propose aussi une fois. Sur un iPhone, c'est
nécessaire pour recevoir des notifications.
