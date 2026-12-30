# Instalar y actualizar Twist and Click

Esta guía es para la persona que pone en marcha Twist and Click en una escuela.
No hace falta saber programar ni usar la línea de comandos: todo se hace desde
el panel de tu hosting y desde el navegador. Calcula unos 30 minutos.

Los nombres de los menús cambian un poco según el hosting (cPanel, Plesk,
Hostinger, IONOS, SiteGround…). Aquí usamos los de cPanel, que es el más
común; en los demás las opciones se llaman de forma parecida.

## Qué necesitas

- **Un plan de hosting con PHP y MySQL.** Casi todos los planes de hosting web
  los incluyen. Hace falta PHP 8.3 o más nuevo y MySQL 8 o MariaDB 10.6 o más
  nuevo.
- **Una dirección para la aplicación**: un subdominio propio, por ejemplo
  `clases.miescuela.com`, o una subcarpeta de la web de la escuela, por
  ejemplo `miescuela.com/clases`. Las dos funcionan; la aplicación encuentra
  su carpeta sola. Un subdominio es más seguro: en una subcarpeta la
  aplicación comparte con el resto de la web el límite de seguridad del
  navegador, así que un fallo en, por ejemplo, un plugin antiguo de WordPress
  podría llegar a la aplicación como un gestor con la sesión abierta.
- **El archivo `twist-and-click-x.y.z.zip`** de la versión que vas a instalar.
- **Una cuenta de correo** de la escuela (por ejemplo `clases@miescuela.com`)
  para enviar las invitaciones a los alumnos. Puedes configurarla al final.

## 1. Elige la versión de PHP

En el panel del hosting, busca **Seleccionar versión de PHP** o **MultiPHP
Manager** (en Plesk: **Configuración de PHP**). Elige **8.3** o una más nueva
para tu dominio y guarda. Si el panel muestra ahí las extensiones de PHP, activa
**zip** y **sodium**: la aplicación solo necesita la primera para añadir un
estilo desde un ZIP, y la segunda para avisarte de que hay una versión nueva.

## 2. Crea la dirección de la aplicación

En **Dominios** o **Subdominios**, crea el subdominio (por ejemplo `clases`).
El panel te propone una carpeta para él, por ejemplo
`public_html/clases.miescuela.com`. Apunta el nombre de esa carpeta: ahí
subirás la aplicación.

**¿Prefieres una subcarpeta?** Solo si el resto de la web se mantiene al día
(mira arriba). Sáltate el subdominio: crea la carpeta (por
ejemplo `clases`) dentro de la carpeta de la web de la escuela, normalmente
`public_html/clases`, y sube ahí la aplicación. La dirección será
`miescuela.com/clases`.

Activa también el certificado de seguridad (HTTPS). En cPanel suele estar en
**SSL/TLS Status** o **Let's Encrypt** y a menudo se activa solo en unos
minutos. Espera a tenerlo antes de ejecutar el asistente: con `http://` a
secas, las contraseñas que escribas en él viajarían sin protección, y el
asistente te lo avisa.

## 3. Crea la base de datos

En **Bases de datos MySQL** (o el **Asistente de bases de datos MySQL**):

1. Crea una base de datos nueva, por ejemplo `dance`.
2. Crea un usuario con una contraseña larga. Usa el generador de contraseñas
   del panel.
3. Añade el usuario a la base de datos con **TODOS LOS PRIVILEGIOS**.

Apunta estos cuatro datos, tal y como los muestra el panel:

| Dato | Ejemplo | Nota |
| --- | --- | --- |
| Servidor | `localhost` | Casi siempre `localhost`. Algunos hostings indican otro, como `mysql.miescuela.com`. |
| Nombre de la base de datos | `cuenta_dance` | Muchos paneles añaden delante el nombre de tu cuenta. Copia el nombre completo. |
| Usuario | `cuenta_dance` | También con el prefijo. |
| Contraseña | | La que has generado. |

## 4. Sube los archivos

1. En el panel, abre el **Administrador de archivos** y entra en la carpeta
   del paso 2.
2. Pulsa **Cargar** y sube el archivo `twist-and-click-x.y.z.zip`.
3. Selecciona el zip, pulsa **Extraer** y extrae en esa misma carpeta.
4. Borra el zip, ya no hace falta.

Dentro de la carpeta tienen que quedar, entre otros, `index.html`, la carpeta
`api`, la carpeta `guides` y un archivo `.htaccess`. Los archivos que empiezan
por punto están ocultos: en **Configuración** del administrador de archivos
marca **Mostrar archivos ocultos** para verlos.

> Si prefieres usar un programa de FTP como FileZilla, descomprime el zip en
> tu ordenador y sube todo su contenido, incluidos los archivos `.htaccess`.

## 5. Ejecuta el asistente de instalación

Abre tu dirección en el navegador, por ejemplo `https://clases.miescuela.com`.
Se abre el asistente de instalación:

1. **Comprobar el servidor.** Todas las líneas deben salir en verde. Si alguna
   sale en rojo, mira [Problemas frecuentes](#problemas-frecuentes), arréglalo
   y pulsa **Volver a comprobar**.

   Después el asistente pide un **código de instalación**, para que solo
   alguien con acceso a tu hosting pueda instalar la aplicación. En el
   administrador de archivos, entra en la carpeta `api/storage/app`, abre el
   archivo cuyo nombre empieza por `install-code` (con **Ver** o **Editar**),
   copia el código de la línea que está debajo de la que dice "setup code" y
   pégalo en el asistente.
   El archivo tiene un nombre al azar y no muestra nada si alguien abre su
   dirección en un navegador; se borra al terminar la instalación.
2. **Base de datos.** Escribe los cuatro datos del paso 3. El puerto es
   `3306` salvo que tu hosting diga otra cosa. Al pulsar **Siguiente** se
   prueba la conexión: si algo no está bien, dice qué dato revisar.
3. **Escuela y primer gestor.** El nombre de la escuela, la zona horaria,
   el idioma, y tu nombre, correo y contraseña de gestor. Las contraseñas
   de la aplicación necesitan al menos 8 caracteres con minúsculas y
   mayúsculas, un número y un símbolo; el formulario marca cada regla mientras
   escribes. Para encontrar tu zona horaria, escribe parte del nombre de una
   ciudad.

   Si la página se recarga a medias, el asistente conserva lo que habías escrito
   hasta que cierres la pestaña, pero vuelve a pedir el código de instalación y
   las contraseñas.

   Si marcas **Añadir una escuela de ejemplo**, la aplicación se llena con
   disciplinas, salas, horario, alumnos de ejemplo y algunas ausencias, para
   que puedas probarla. Elige cuál: Swingeando (24 alumnos, precios al mes o
   al trimestre), Bosque Swing (50 alumnos, precio por periodo) o Cabaret
   Swing (100 alumnos, bonos según clases a la semana). Cada una trae su
   aspecto, que puedes cambiar en **Ajustes > Apariencia**. Se quitan con un
   botón en **Ajustes > Sistema** cuando quieras empezar de verdad.

Pulsa **Instalar**. Tarda unos segundos (hasta un minuto con la escuela de
ejemplo). Después entra con el correo y la contraseña que has elegido.

El asistente solo aparece una vez. Ha guardado la configuración en el archivo
`api/.env`: no lo borres ni lo compartas, contiene la contraseña de la base de
datos.

## 6. Comprueba la seguridad

**Ajustes > Sistema > Estado de la instalación** hace estas comprobaciones
por ti y muestra cada una en verde o en rojo. Los pasos de abajo explican qué
significa cada una y cómo arreglarla.

1. **HTTPS.** Abre la dirección con `https://` y comprueba que carga bien.
   Después, en **Ajustes > Sistema**, activa **Forzar HTTPS** para que nadie
   entre sin cifrar. La aplicación lo escribe en su `.htaccess` y lo vuelve a
   poner después de cada actualización. (Si tu panel tiene su propia opción
   **Forzar HTTPS**, en cPanel en **Dominios**, también sirve.)

2. **Archivos privados.** Abre `https://tu-direccion/api/.env` en el
   navegador. Tiene que salir la aplicación o un error, nunca un texto con
   `DB_PASSWORD`. Si ves ese texto, tu hosting no aplica los archivos
   `.htaccess`: no uses la aplicación y contacta con tu hosting.

3. **Archivos secretos.** La aplicación deja `api/.env`, los registros y las
   copias de la base de datos legibles solo para tu cuenta del hosting, de modo
   que otro cliente del mismo servidor no pueda leerlos del disco. Si la línea
   **Archivos secretos en el servidor** no sale en verde, explica qué hacer.

4. **Copias de la base de datos.** La línea sale en ámbar hasta que un gestor
   descarga una copia: se guardan en el mismo hosting que la aplicación. Mira
   **Copias de la base de datos y cambio de hosting**, más abajo.

5. **Acceso en dos pasos de los gestores.** Un gestor ve y puede copiar todos
   los datos de la escuela. Actívalo en **Mi perfil**; si hay más de un gestor,
   activa además **Exigirlo a los gestores** en **Ajustes > Normas de la
   escuela**.

6. **Solo si la aplicación está detrás de una CDN o proxy** como Cloudflare
   (la mayoría de escuelas puede saltarse esto). La aplicación limita los
   intentos fallidos de entrar por visitante, y por defecto no se cree la
   dirección del visitante que reenvía un proxy, porque cualquiera podría
   falsificarla. Detrás de un servicio así, todos los visitantes parecerían el
   mismo. Añade una línea en `api/.env` con las direcciones del servicio,
   separadas por comas, por ejemplo
   `DANCE_TRUSTED_PROXIES=173.245.48.0/20,103.21.244.0/22` (Cloudflare publica su
   lista).

## 7. Configura el correo

Sin correo, la aplicación funciona, pero los alumnos no reciben la invitación
para crear su contraseña y nadie puede recuperar una contraseña olvidada.

1. En el panel del hosting, en **Cuentas de correo**, crea una cuenta, por
   ejemplo `clases@miescuela.com`. Pulsa **Conectar dispositivos** o
   **Configurar cliente de correo** para ver sus datos: el **servidor de
   salida (SMTP)**, el **puerto** (normalmente 465) y el usuario (normalmente
   la dirección completa).
2. En la aplicación, ve a **Ajustes > Correo**, escribe esos datos y
   la contraseña de la cuenta, luego tu propia contraseña de gestor (se
   pide cada vez, para que nadie en un ordenador desatendido pueda desviar el
   correo de la escuela) y pulsa **Guardar**. Si más adelante cambias el
   servidor o el usuario, escribe también otra vez la contraseña de la cuenta.
3. Pulsa **Enviar correo de prueba**. Te llega un correo a tu dirección de
   gestor. Si no aparece en unos minutos, mira en la carpeta de spam.

Si sale un error, revisa el servidor y la contraseña, o prueba el puerto
`587`. También puedes usar la cuenta de otro proveedor de correo que permita
SMTP.

Si el error dice que el servidor no ha respondido y los datos son correctos,
puede que tu hosting bloquee los correos que salen. Algunos lo hacen, sobre todo
con servidores virtuales (VPS). Mira en su panel si hay un cortafuegos (firewall)
que bloquee los puertos `465` y `587`, o pide a su soporte que los abra.

> Si alguien técnico prefiere configurarlo en el archivo `api/.env` (valores
> `MAIL_`), también funciona: la aplicación usa ese archivo cuando el
> formulario de Ajustes está vacío.

### Límites de envío y spam

Los proveedores de correo limitan cuántos correos envía una cuenta, y la
bloquean un tiempo cuando se pasa. En **Ajustes > Correo**, pon el **Máximo de
correos por hora** y el **Máximo de correos por día** un poco por debajo del
límite de tu proveedor, para dejar margen a los correos que envíes a mano. Para
los proveedores de esta tabla, la aplicación te recomienda los números:

| Cuenta | Permite (diciembre de 2026) |
| --- | --- |
| Gmail gratuito | 500 al día |
| Google Workspace | 2.000 al día |
| Hostinger Business Starter | 1.000 al día |
| Hostinger Business Standard o Premium | 3.000 al día |
| IONOS | 50 por hora la primera semana, 500 después de un mes |
| OVHcloud (MX Plan) | unos 200 por hora |
| Brevo, plan gratuito | 300 al día |

Para cualquier otro, busca «límites de envío» en la ayuda de tu proveedor.

Para que tus correos no sean rechazados ni acaben en spam, tu dominio tiene que
responder por ellos con dos registros, **SPF** y **DKIM**. La mayoría de
hostings los añaden solos; en cPanel están en **Email Deliverability** (capacidad
de entrega del correo). **Ajustes > Sistema > Estado de la instalación** dice si
tu dominio los tiene.

## 8. Añade la tarea programada

Los avisos de plazas libres, por notificación o por correo, y la bandeja de salida (cancelaciones,
invitaciones en grupo) los envía una tarea que el servidor ejecuta solo.
En el panel del hosting, abre **Cron Jobs** (tareas programadas) y añade una
que se ejecute **cada minuto** (o cada cinco, si el hosting no deja menos) con
esta orden, cambiando la ruta por la carpeta del paso 2:

```
php /home/tuusuario/public_html/clases.miescuela.com/api/artisan schedule:run
```

Algunos paneles necesitan la ruta completa de PHP, por ejemplo
`/usr/local/bin/php`. **Ajustes > Sistema** dice cuándo se ejecutó por última
vez. Sin ella, la aplicación envía igualmente esos avisos mientras alguien la
usa, pero más tarde.

## 9. Empieza

- Si instalaste la escuela de ejemplo, quítala en **Ajustes > Sistema** antes
  de dar de alta a los alumnos reales.
- La [Guía del gestor](manager.md) explica cómo preparar la escuela,
  el horario, los alumnos y las inscripciones.

## Actualizar a una versión nueva

Una actualización no borra nada: los alumnos, las clases y los ajustes se
quedan. Hazla en un momento tranquilo, porque durante unos minutos la
aplicación no se puede usar.

### 1. Guarda tu configuración

En el administrador de archivos, descarga `api/.env` y guárdalo en un sitio
privado. La copia de la base de datos la hace la aplicación sola justo antes
de actualizar (paso 3); si quieres tener otra en tu ordenador, en **Ajustes >
Sistema > Copias de la base de datos** pulsa **Hacer una copia ahora** y
descárgala.

### 2. Sube la versión nueva

Descarga las versiones nuevas solo desde la dirección que enlaza la aplicación
en **Ajustes > Sistema**: ese aviso solo aparece cuando el archivo de versiones
lleva la firma de quien publica la aplicación. Para personas técnicas: cada zip
viene con una firma `.minisig`, que `minisign -Vm twist-and-click-<versión>.zip
-p minisign.pub` comprueba con el archivo `minisign.pub` de la versión que
tienes instalada ahora.

1. En el administrador de archivos, entra en la carpeta de la aplicación.
2. Sube el zip nuevo y extráelo en esa misma carpeta. Cuando pregunte, elige
   **sobrescribir** los archivos existentes.
3. Borra el zip.

El zip no trae `api/.env` ni lo que hay en `api/storage`, así que tu
configuración y tus datos se quedan como estaban. No borres esas dos cosas.

La versión nueva sustituye el `.htaccess`. Si tenías **Forzar HTTPS**
activado, la aplicación lo vuelve a escribir sola en cuanto alguien la usa.

### 3. Actualiza la base de datos

Abre la aplicación y entra como gestor. Si la versión nueva trae cambios
en la base de datos, verás la pantalla **Hay una nueva versión**: pulsa
**Actualizar ahora**. Antes de cambiar nada, la aplicación guarda una copia
de la base de datos. Mientras tanto, los alumnos ven un aviso de que la
escuela se está actualizando.

En **Ajustes > Sistema** puedes comprobar el número de la versión instalada.

### Si algo sale mal

En **Ajustes > Sistema > Copias de la base de datos**, pulsa **Recuperar esta
copia** en la que dice **Antes de actualizar**: los datos vuelven a como
estaban. Si la versión nueva no llega a funcionar, sube y extrae también el zip
de la versión anterior.

## Copias de la base de datos y cambio de hosting

La aplicación guarda una copia de la base de datos cada día y antes de cada
actualización, en `api/storage/app/private/backups`. Conserva las diarias de
una semana, las cinco últimas de las demás y la de antes de la última
actualización.

Esas copias están en el mismo hosting que la aplicación: si se pierde el
hosting, se van con él. Por eso, más o menos una vez al mes, un gestor abre
**Ajustes > Sistema > Copias de la base de datos**, pulsa **Descargar** en la
más reciente, escribe su contraseña y guarda el archivo en un sitio privado
(contiene el nombre, el correo y el teléfono de todos los alumnos). El
**estado de la instalación** se pone en ámbar tras 30 días sin descargar
ninguna, y en rojo cuando la copia diaria ha dejado de hacerse.

Una copia contiene la base de datos y nada más. Para volver a montar la escuela
en otro sitio necesitas además, guardados en un lugar seguro:

- `api/.env`, descargado una vez. Su línea `APP_KEY` es la clave que protege la
  contraseña del correo, las claves del acceso en dos pasos y los correos que
  esperan para salir.
- Los estilos que añadió la escuela (sus archivos ZIP) y, si quieres
  conservarlos, los vídeos resumen (`api/storage/app/private/recaps`).

**Cambiar de hosting mientras el antiguo funciona.** Copia todos los archivos
de la carpeta, incluidos `api/.env` y `api/storage`, exporta la base de datos
desde la herramienta de bases de datos del hosting (phpMyAdmin) e impórtala en
el hosting nuevo. Si los datos de la base de datos cambian, corrige los valores
`DB_` de `api/.env`.

**Empezar de nuevo a partir de una copia descargada.**

1. Instala la aplicación en el hosting nuevo como en los pasos 1 a 5, con una
   base de datos nueva y vacía. Usa la versión más reciente, nunca una anterior
   a la que tenía la escuela: la aplicación rechaza una copia guardada con una
   versión más nueva que ella. Sirve cualquier nombre de escuela y cualquier
   gestor: la copia los sustituye.
2. En el Administrador de archivos, abre el `api/.env` nuevo y cambia su línea
   `APP_KEY` por la del `api/.env` que guardaste.
3. Entra y abre **Ajustes > Sistema**. La aplicación guarda su primera copia, y
   con ella crea la carpeta `api/storage/app/private/backups`.
4. Sube tu copia a esa carpeta, con el nombre con el que se descargó, y recarga
   la página: aparece en la lista.
5. Pulsa **Recuperar esta copia** en ella y escribe tu contraseña.
6. Entra otra vez, ahora con el correo y la contraseña que tenías en la
   escuela. El gestor del paso 1 ya no existe.
7. Añade otra vez los estilos y sigue los pasos 6 a 8 (seguridad, correo, tarea
   programada). La cuenta de correo viene con la copia: envía un correo de
   prueba.

Sin la `APP_KEY` antigua, los datos de la escuela están todos, pero la
aplicación no puede leer la contraseña del correo ni las claves del acceso en
dos pasos. Escribe otra vez la contraseña del correo en **Ajustes > Correo**;
los alumnos necesitan un enlace nuevo al calendario. El acceso en dos pasos queda
entonces desactivado para todos: hasta que cada persona lo active de nuevo en
**Mi perfil**, le basta su contraseña para entrar. Si eres gestor, hazlo
enseguida.

## Líneas opcionales en `api/.env`

El asistente solo escribe ahí lo que es propio de tu escuela. Nadie necesita las
líneas de abajo, pero alguien técnico puede añadir alguna, cada una en su propia
línea. Los cambios valen desde la siguiente página.

| Línea | Para qué |
| --- | --- |
| `DANCE_BACKUP_PATH=/home/tuusuario/copias` | Otra carpeta para las copias de la base de datos. Fuera de la carpeta de la web. |
| `DANCE_RECAP_PATH=/home/tuusuario/videos` | Otra carpeta para los vídeos resumen de las clases. |
| `DANCE_SKINS_PATH=/home/tuusuario/estilos` | Otra carpeta para los estilos que añadas. |
| `DANCE_LEAKED_PASSWORD_CHECK=false` | Las contraseñas nuevas ya no se comparan con la lista de las filtradas. |
| `DANCE_TRUSTED_PROXIES=…` | Las direcciones de un CDN o proxy delante de la aplicación (paso 6). |
| `MAIL_HOST=…`, `MAIL_PORT=587`, `MAIL_USERNAME=…`, `MAIL_PASSWORD=…` | La cuenta de correo, mientras el formulario de **Ajustes > Correo** esté vacío. |

Si cambias una de las tres carpetas, mueve a la nueva lo que haya en la antigua.

## Problemas frecuentes

**Una línea en rojo en "Comprobar el servidor".**

- *Versión de PHP*: vuelve al paso 1 y elige 8.3 o más nueva.
- *Extensión de PHP*: en la página de versión de PHP del panel suele haber una
  lista de extensiones; activa la que falta (por ejemplo `pdo_mysql`).
- *Carpeta con permiso de escritura*: en el administrador de archivos, pulsa
  la carpeta indicada (`api/storage`, `api/bootstrap/cache` o `api`) con el
  botón derecho, **Cambiar permisos**, y pon `755`. Si sigue en rojo, prueba
  `775`. Aplícalo también a las subcarpetas de `api/storage`.

**"No se ha podido conectar con la base de datos".** Revisa que el nombre de
la base de datos y el usuario lleven el prefijo de tu cuenta, que el usuario
esté añadido a la base de datos con todos los privilegios, y el servidor.

**Página en blanco o "Error 500".** Comprueba la versión de PHP y que el
archivo `.htaccess` esté en la carpeta principal y en `api`. El detalle del
error está en `api/storage/logs`.

**"No encontrado" al recargar una página de la aplicación.** Falta el
`.htaccess` de la carpeta principal, o el hosting no permite archivos
`.htaccess`. Vuelve a extraer el zip con **Mostrar archivos ocultos** activado.

**"Los archivos privados no se pueden descargar desde la web" sale en rojo.**
Tu navegador ha pedido a tu dirección `api/.env` y `api/composer.json`
y los ha recibido: tu hosting ignora `api/.htaccess`, así que tras instalar
cualquiera podría descargar la contraseña de la base de datos. Vuelve a subir
los archivos `.htaccess` (con los archivos ocultos a la vista) o pide a tu
hosting que permita los archivos `.htaccess` (en Apache, `AllowOverride All`).
No instales hasta que la línea salga en verde.

**"El código de instalación no es correcto".** Cópialo otra vez del archivo
`install-code-….php` de `api/storage/app`; solo cuentan las letras y los números, no
los guiones ni las mayúsculas. Si el archivo no está, recarga la página de
instalación y se vuelve a crear (`api/storage` tiene que poder escribirse).

**La página de instalación aparece otra vez.** Falta el archivo
`api/storage/app/installed.json`, normalmente porque se borró la carpeta
`api/storage`. Restaura la copia de seguridad. Si no tienes, la escuela sigue en
la base de datos:

- Si `api/.env` sigue ahí, crea un archivo vacío llamado `installed.json` en
  `api/storage/app` y recarga la página.
- Si tampoco está `api/.env`, instala en una base de datos nueva y vacía, y luego
  importa encima una copia de la antigua con la herramienta de bases de datos de
  tu hosting (phpMyAdmin).

El asistente nunca instala encima de una base de datos que ya tiene una escuela.

**He olvidado la contraseña de gestor.** Usa **¿Has olvidado tu
contraseña?** en la página de entrada. Hace falta tener el correo configurado,
por eso conviene hacerlo nada más instalar.

**He perdido el móvil** (acceso en dos pasos). Entra con uno de los códigos de
recuperación que guardaste al activarlo y después desactiva y vuelve a activar
el acceso en dos pasos en **Mi perfil** con el móvil nuevo. Sin códigos de
recuperación, un gestor puede quitárselo a un alumno (en su página) o a un
profesor (en **Escuela > Profesorado**). A otro gestor no: quien lleve el
hosting abre su terminal (SSH, o el terminal del panel del hosting) y ejecuta,
con el correo del gestor:

```
php /home/tuusuario/public_html/clases.miescuela.com/api/artisan two-factor:off gestor@miescuela.com
```

Ese gestor entra entonces solo con su contraseña y puede volver a activarlo.

**«Notificaciones en el móvil» sale en ámbar en el estado de la instalación.** Las notificaciones salen
de tu hosting hacia los servicios de Google, Apple, Mozilla y Microsoft, y el tuyo
cierra esa salida. Pide a tu hosting que permita las conexiones HTTPS salientes
(puerto 443) a `fcm.googleapis.com`, `*.push.apple.com`,
`*.push.services.mozilla.com` y `*.notify.windows.com`. Mientras tanto, esos avisos
van por correo. Las notificaciones necesitan además que la aplicación se abra con
`https`.

**Estilos.** Los que añade la escuela en **Ajustes > Apariencia** son carpetas
en `api/storage/app/skins`. También puedes copiar ahí la carpeta de un estilo.
Las copias de la base de datos no los incluyen. La guía **Hacer un estilo**
explica qué lleva una.

**Vídeos resumen.** Se guardan en `api/storage/app/private/recaps`, que no se
puede abrir desde la web. Para guardarlos en otro sitio, como un disco más
grande, escribe la carpeta en `api/.env` como
`DANCE_RECAP_PATH=/ruta/de/la/carpeta` y dale permiso de escritura. Las copias de
la base de datos no los incluyen: copia también esa carpeta si quieres
conservarlos. Para hacer un vídeo más ligero hay que abrir la aplicación con
https en un Chrome, Edge o Safari actualizado; en otro caso se envía el original,
si es un vídeo H.264 de hasta 200 MB.

**Servidor propio con nginx.** Para personas técnicas: el zip incluye
`nginx.conf.example` con la configuración equivalente a los `.htaccess`.
