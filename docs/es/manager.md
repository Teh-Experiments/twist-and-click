# Guía del gestor

Esta guía explica cómo usar Twist and Click como gestor de la escuela: qué
preparar al principio, el día a día y lo que ven los alumnos. Para instalar o
actualizar la aplicación, mira la [Guía de instalación](install.md).

## Primeros pasos

En el ordenador, el menú está a la izquierda: arriba lo del día a día (**Hoy**,
**Calendario**, **Alumnos**, **Inscripciones**, **Eventos**, **Estadísticas**) y debajo el
grupo **Configuración** (**Escuela**, **Ajustes**). En el
móvil, la barra de abajo tiene **Hoy**, **Calendario** y **Alumnos**, y el resto
está en **Más**.

Prepara la escuela en este orden, porque cada paso usa lo del anterior:

1. **Escuela**: disciplinas con sus niveles, salas, periodos y festivos.
2. **Calendario**: las clases que se repiten cada semana (**Nueva clase**).
3. **Alumnos**: dales de alta y envíales la invitación.
4. **Inscripciones**: apunta a cada alumno en sus clases del periodo.

Si instalaste la escuela de ejemplo, puedes mirar cómo está montada y después
quitarla en **Ajustes > Sistema > Quitar los datos de ejemplo**.

En todas las pantallas, si te vas o cierras una ventana con cambios sin guardar,
la aplicación te pregunta antes; **Seguir editando** lo deja todo como estaba.
**Cancelar** cierra la ventana sin preguntar. Si al **Guardar** falta algo, te
lleva hasta ello.

## Escuela

**Disciplinas y niveles.** Una disciplina es un estilo de baile, por ejemplo
Lindy hop o Tango. Puede ser:

- **En pareja**: los alumnos bailan como _leader_, _follower_ o ambos roles.
  La aplicación cuenta cuántos hay de cada rol en cada clase.
- **Individual**: sin roles, por ejemplo Solo jazz. Si más tarde la pones en
  pareja, sus alumnos aún no tienen rol: la aplicación te lo pregunta antes, e
  **Inscripciones** señala esas clases hasta que digas quién es leader y quién
  follower.

Cada disciplina tiene sus niveles. Arrástralos para ordenarlos del más fácil al
más difícil: el orden importa para las plazas libres. Cada disciplina muestra
sus clases semanales y sus alumnos este periodo, y cada nivel sus alumnos. Haz
clic en una disciplina o un nivel para cambiarlo; **Eliminar** está dentro de
ese formulario.

**Salas.** Dos clases no pueden coincidir en la misma sala a la vez. Cada sala
es una tarjeta con su capacidad, cuántas clases semanales y horas a la semana
tiene, y su clase más llena este periodo frente a la capacidad ("15 de 20
plazas ocupadas"). **Ver en el calendario** abre el calendario en esa sala.

**Periodos.** Un periodo es el tiempo que dura una inscripción: mensual,
bimestral o trimestral. Las clases semanales se convierten en sesiones con fecha
para cada semana del periodo. Los periodos no pueden solaparse, y cada uno dura
como mucho un año. Primero sale el periodo actual, con lo que lleva ("Semana 12
de 14 · quedan 12 días"), luego los próximos y, plegados, los pasados. Cada
tarjeta muestra sus semanas, fechas de clase, fechas sin clase por festivos y
alumnos inscritos. Un aviso amarillo indica si hay días entre dos periodos que
ningún periodo cubre: esos días no hay clases.

**Alumnos por clase**, en el formulario del periodo, despliega la lista de
clases para decir cuántos alumnos admite cada una en ese periodo. Deja una clase
vacía para usar la capacidad de su sala, que sale en gris. El número puede ser
menor o mayor que el de la sala. Un periodo nuevo empieza con los números del
último. Nunca te impide nada: puedes inscribir a más alumnos, e
**Inscripciones** dice cuántos hay por encima del límite.

Con el botón **Precios** de su tarjeta pones lo que cuesta cada clase semanal
en la que está inscrito un alumno, en una o varias **formas de pago**: **por
periodo entero**, **por trimestre**, **por mes**, **por semana** o **por clase**
(cada fecha de clase; los festivos y las clases canceladas no se cobran). Así
cada escuela cobra a su manera, y puede ofrecer por ejemplo 50 € al mes o 140 €
al trimestre, más barato si pagan de una vez. Quien está solo parte de un mes o
trimestre paga su parte. Con más de una forma de pago eliges cuál tienen las
inscripciones nuevas. Ahí mismo puedes poner otro precio a las clases que
cuesten distinto (por ejemplo una clase de 90 minutos), para cada forma de
pago. Un periodo nuevo copia los precios del anterior. Con los precios,
**Estadísticas > Ingresos** calcula lo que la escuela debería ingresar. La
moneda se elige en **Ajustes > Normas de la escuela**.

Los **bonos** ponen precio según cuántas clases a la semana hace cada alumno,
como hacen muchas escuelas: por ejemplo Uno (1 clase) 45 € al mes, Doble (2
clases) 80 € y Total (3 clases) 110 €. Se añaden en **Bonos**, en el mismo
diálogo, con un precio para cada forma de pago menos por clase: un bono es para
tantas clases a la semana, no para cada fecha. Quien hace más clases que el bono
más grande paga ese bono más los que quepan en el resto (5 clases = Total y
Doble), y las clases que ningún bono cubre cuestan el precio normal. Las clases
con precio propio quedan fuera de los bonos.

Las **parejas** pueden pagar menos que dos personas por separado. En
**Parejas: dos personas juntas**, en el mismo diálogo, pon lo que pagan los dos
juntos por una clase, en cada forma de pago: por ejemplo 72 € al mes en vez de
40 € cada uno. Cada uno debe la mitad. Déjalo vacío si las parejas pagan lo
mismo que los demás. Una clase con precio propio también puede tener su precio
por pareja; si no lo tiene, cada uno paga el precio de esa clase. Una clase
bailada en pareja a este precio no cuenta para los bonos. El precio vale
mientras son pareja en **Inscripciones**: si empiezan o lo dejan a mitad, solo
cuestan menos los días que están juntos.

Una **clase suelta** también tiene precio, para quien no está inscrito y viene
una sola vez, como un visitante de otra ciudad. Está en el mismo diálogo, y una
clase que cueste distinto puede tener el suyo. Si lo dejas vacío, es el precio
por clase (cada fecha), cuando lo ofreces.

**Festivos.** Los días festivos no hay clase: sus sesiones salen como canceladas
y se recuperan solas si quitas el festivo. Cada festivo muestra sus fechas,
cuántos días dura, su periodo y cuántas clases quita. Las clases que ya se han
dado nunca se cancelan. Primero salen los próximos; los pasados quedan plegados.
Al añadir o cambiar uno, el formulario te dice antes de guardar qué clases se
cancelan y a cuántos alumnos y profesores afecta. Si dejas marcada la casilla,
cada uno recibe un solo aviso con sus clases canceladas. Si acortas o eliminas
un festivo, puedes avisar igual de las clases que al final sí se dan. El último
día se rellena solo con el primero; cámbialo si el festivo dura más. Una fecha
que habías pasado a otra hora o a otra sala conserva esa sala, por si eliminas
el festivo. Para dejarla libre, abre la fecha y elige **Cancelar esta fecha del
todo** en su menú.

**Profesorado.** Cada profesor tiene una cuenta y recibe un correo para crear
su contraseña. Elige qué ve: **Solo sus clases** o **Todo el calendario** (para
quien sustituye a otros). En ambos casos puede marcar quién no ha venido en
las fechas que ve. Cada profesor muestra sus clases; asigna el profesorado de
una clase marcándolo en el formulario de la clase (ver Calendario). El
profesorado desactivado no puede entrar. Los nombres escritos en las clases
antes de que hubiera cuentas salen en **Nombres de profesor sin cuenta**:
**Crear cuenta** convierte uno en un profesor que se queda con esas clases.

**Insignias.** Las insignias propias de la escuela, que entregas tú (mira
**Progreso e insignias**).

Para cambiar una sala, un periodo o un festivo, haz clic en su tarjeta; la de un
periodo tiene además el botón **Editar**. **Eliminar** está dentro de ese
formulario. Si acortar las fechas de un periodo, o eliminarlo, se lleva alumnos,
avisos de ausencia o plazas ocupadas, la aplicación te dice cuántos y pregunta
antes; al acortarlo pregunta también por las fechas con hora, sala o profesor
propios. Si fue sin querer, pon otra vez las fechas de antes: las clases que
habías cancelado vuelven canceladas, y también vuelven los avisos de ausencia.
Una fecha con hora, sala o profesor propios vuelve como todas las semanas.

## Calendario

El calendario muestra las clases reales de cada semana, con un color por
disciplina, la hora de inicio y de fin, la sala y el profesorado, cuántos vienen
de los inscritos y un aviso si falta algún rol. Si hay más de una sala, las
pestañas de arriba muestran una sala cada vez. En el móvil se ve un día cada
vez: elige el día en la fila de arriba.

**Clases semanales.** El horario también se prepara en el calendario. Pulsa
**Nueva clase**, o el **+** de un día, y elige disciplina, nivel, sala, día,
hora, duración y profesorado (marca sus cuentas, o escribe solo un nombre para
un profesor sin cuenta). La clase se repite cada semana en todos los
periodos, desde la fecha que pongas en **Desde qué fecha** (la semana que estás
viendo, o hoy). El lápiz de una clase edita esa clase semanal: el cambio vale
para todas las semanas.

- **Cambiar el día, la hora, la duración o la sala desde una fecha.** Elige en
  **Desde qué fecha** cuándo empieza el cambio; las fechas anteriores se quedan
  como están. El resto (nivel, profesorado, plazas libres) cambia hoy, y las
  clases ya dadas conservan el nivel y el profesorado que tenían. El formulario
  te dice a cuántos alumnos afecta y, si dejas marcada la casilla, ellos y el
  profesorado con cuenta reciben un aviso con el antes y el después. Los alumnos
  ven el cambio también en **Mis clases**.
- **Cambiar quién la da todas las semanas.** Marca o desmarca profesores en el
  mismo formulario. Los que entran o salen de la clase reciben un aviso, salvo que
  desmarques la casilla.
- Cada clase puede tener un cambio esperando su fecha. Si vuelves a editarla
  lo ves en el formulario, con **Quitar el cambio** para dejarla como estaba.
- Para cambiar la hora, la sala o el profesor de una fecha suelta, cancelarla o
  bloquear sus plazas libres, ábrela. A otro día no se puede mover. Un reloj
  junto a la hora marca las fechas que tienen otra hora, sala o profesor.
- Si al cambiar el día o la hora se fueran a quitar fechas que ya tienen
  ausencias, plazas libres cogidas o su propia hora, sala o profesor, la
  aplicación te dice cuántas y te pregunta antes de seguir.
- Si al guardar una clase algún alumno o profesor se quedara con dos clases a la
  misma hora, la aplicación te dice quién y en qué clase, y te pregunta antes de
  seguir. Puedes guardarla igualmente y arreglarlo después.
- **Desactivar** una clase quita sus fechas futuras pero conserva el historial.
  Sus alumnos salen de ella, así que dejan de contar en los ingresos previstos y
  pueden apuntarse a la clase que la sustituya: la aplicación te dice cuántos son
  y pregunta antes. La aplicación no les avisa: avísales tú. Las clases
  inactivas están en la lista plegada **Clases inactivas**, debajo de la semana, donde puedes editarlas o reactivarlas. Una
  clase reactivada empieza vacía: vuelve a inscribir a sus alumnos. Una clase que
  ya se ha dado alguna vez no se puede eliminar: desactívala.
- **No abrir plazas libres en esta clase** evita que alumnos de otras clases
  ocupen huecos en ella.
- Los días que aún no cubre ningún periodo, las clases semanales se ven con
  borde discontinuo y sin fecha, para que puedas preparar el horario antes de
  añadir el periodo. Si el periodo siguiente ya existe, el calendario dice
  cuándo empieza y te lleva a esa semana.

**Una fecha de clase.** Al pulsar una clase se abre esa fecha: el estado, tres
cifras (vienen, leaders / followers y plazas libres) junto a los asistentes en
dos columnas, _leaders_ y _followers_, con quien cubre una plaza libre dentro de
su rol. Quien ha avisado de que no va aparece aparte, en **No vienen**. En una
pantalla ancha, **Editar la clase semanal** y **Bloquear plazas libres** son
botones arriba; en pantallas más pequeñas están en el botón **Más**, con el
resto:

- **Editar la clase semanal** (todas las semanas, desde la fecha que elijas).
- **Cambiar hora o sala solo este día**: las demás semanas no cambian. Alumnos y
  profesorado ven en esa fecha qué ha cambiado y qué es lo habitual, y con la
  casilla marcada reciben un aviso con el antes y el después. Si la sala está
  ocupada a esa hora, te dice por qué clase. **Volver a lo habitual** lo
  deshace. Si después cambias la clase semanal, esa fecha conserva lo suyo,
  salvo que la clase pase a otro día de la semana: entonces se elimina, y la
  aplicación te lo pregunta antes.
- **Cambiar quién la da, solo este día**: marca los profesores de esa fecha o
  escribe el nombre de alguien sin cuenta. La lista dice quién da otra clase a
  esa hora y quién ha avisado de que no puede. Los alumnos ven el nombre nuevo.
  Quien la da ese día ve la fecha en su calendario, con quién viene, aunque solo
  vea sus clases, y recibe los avisos sobre ella. Con la casilla marcada, los
  profesores a los que afecta reciben un aviso. **Volver a lo habitual** lo
  deshace. Si luego desactivas a quien la iba a dar, sus fechas vuelven a los
  profesores de siempre, que reciben un aviso. Si quien la da siempre había
  dicho que no puede, esa fecha vuelve a salir en **Requiere atención**.
- **Cancelar esta clase** (por ejemplo si falta el profesor) o **Deshacer la
  cancelación**. Puedes añadir una nota y dejar marcado **Avisar a los alumnos
  y profesores de esta clase**, para que los inscritos (y quien cogió
  una plaza libre) y el profesorado de la clase con cuenta reciban un aviso con
  la nota. Al deshacerla pasa lo mismo: se les avisa de que la clase sí se da.
  Si un alumno de la clase había cogido entretanto una plaza en otra a esa hora,
  la devuelve, y la aplicación te lo dice. Si la fecha ya ha pasado, no se
  avisa a nadie.
- **Bloquear plazas libres** solo en esa fecha.

**Cuando falta alguien.** Si a una fecha en pareja le faltan _leaders_ o
_followers_, su columna dice cuántos, con **Añadir a alguien**. Primero salen
los alumnos con el nivel y el rol que hacen falta; también puedes ver a los
demás, con el motivo por el que no salían. A quien está en pausa o tiene otra
clase a esa hora no se le puede elegir. Quien añades queda en la lista al
momento, solo ese día, así que habla antes con la persona; con la casilla
marcada la aplicación también le avisa. Funciona también antes de que termine el plazo
de aviso, y con las plazas libres desactivadas o bloqueadas. Sale con la
etiqueta **Añadido por la escuela**, cuenta como plaza libre cubierta, y tú (o
esa persona) podéis liberar la plaza. Si la liberas tú antes de la clase,
recibe un aviso.

**Alguien que viene solo a una clase.** Por ejemplo, si alguien está de visita
desde otra ciudad, pulsa **Añadir visitante** en la fecha de la clase y escribe
su nombre, su rol en las clases en pareja y, si quieres, una nota. No necesita
cuenta. Sale con la etiqueta **Visitante** y cuenta solo ese día, en el
equilibrio de _leaders_ y _followers_ y, por tanto, en las plazas libres. En el
número de personas sale aparte de tus alumnos: «Vienen 11 de 12, más 1 de
visita». En el calendario semanal es una marca de mapa con **+1** junto a la
cifra. Si un alumno de esa clase se llama igual, la aplicación pregunta si es
otra persona antes de añadirlo. La clase puede pasar de su límite (la capacidad
de su sala, o su propio número en **Alumnos por clase**): la aplicación te dice
por cuántas personas, pero nunca te lo impide. También puedes apuntarlo después
de la clase. Su visita sale en las estadísticas de la clase, no en la asistencia
de los alumnos. **Quitar** lo borra de la lista. La aplicación no escribe a los
visitantes: si cancelas o cambias una fecha, cambias la clase semanal o añades
un festivo, te recuerda a quién tienes que avisar tú.

**Lo que paga un visitante** es el precio de la clase suelta, que pones en los
**Precios** del periodo. Puedes escribir otro al añadirlo, o pulsar después la
cantidad junto a su nombre; 0 es gratis. Si la clase no tiene ese precio, tienes
que escribir lo que paga. Los profesores ni ven ni ponen precios: cuando uno
añade un visitante a una clase sin precio, ves **Sin precio** junto al nombre, y
también te lo dice **Estadísticas > Ingresos**. Los ingresos previstos cuentan
lo que pagan los visitantes en el mes en que vienen; por una clase cancelada no
paga nadie.

**Cuando un profesor no puede darla**, lo dice desde su página de la clase.
Recibes un aviso, sale en **Requiere atención** y en la página de la fecha, con
su nota. Los alumnos no lo ven. **Elegir quién la da** pone a otra persona solo
ese día, y el aviso queda resuelto. También puedes cancelar la clase, o hablarlo
y pulsar **Marcar como resuelto**.

## Alumnos

Pulsa **Nuevo alumno** y escribe su nombre, correo y, si quieres, teléfono e
idioma. Con **Enviar invitación por correo** el alumno recibe un enlace para
crear su contraseña (hace falta el correo configurado en **Ajustes**). Si la
invitación no llega, reenvíala desde la ficha del alumno.

La lista muestra 25 alumnos por página. Sus datos (clases, ausencias y
disciplinas, como insignias de colores con sus iniciales; pasa el ratón por
encima para ver el nombre y los niveles, como "Lindy hop · Intermedio 2") son
de un periodo: el actual, o el que elijas arriba. Al lado, **Todas las
disciplinas** deja solo a los alumnos con clases de las disciplinas que
marques. Las pestañas separan la lista: **Inscritos**, **Sin clases**, **Sin
renovar**, **Sin invitar** (aún no se les ha enviado la invitación; sale solo si
hay alguien), **Invitación pendiente** e **Inactivos**. Para ver quién no se ha
apuntado todavía al periodo siguiente, elígelo y abre **Sin clases**; **Sin
renovar** deja solo a los que bailaban hasta el final del periodo anterior, y
el filtro de disciplinas va entonces por lo que hacían en él (sus insignias
de entonces salen más claras). La lista recuerda lo que elegiste al abrir un
alumno y volver; **Quitar filtros** la deja como al principio.

Encima de la lista hay acciones para los alumnos que muestra, o solo para los
que marques (en el ordenador, cada fila tiene una casilla; la de la cabecera
marca toda la página). **Recordar inscripción** escribe a los que no
tienen ninguna clase en el periodo de la lista, con una nota tuya si quieres
(un precio de reserva anticipada, una fecha para contestar), pidiéndoles que
avisen a la escuela si quieren seguir bailando. **Invitar** envía la primera
invitación a todos los que no la han recibido. **Reenviar invitación** vuelve
a enviar la invitación a los que aún no han creado su contraseña. **Exportar
CSV** los descarga como hoja de cálculo con sus datos de contacto, estado,
disciplinas y niveles, y cifras.

La ficha del alumno tiene pestañas. **Datos** es lo de ahora: arriba sus
**niveles** de un vistazo (una línea por estilo y, en cada una, su nivel de
leader y de follower, los mismos que él ve en **Mis niveles**), sus clases
del periodo en curso y del siguiente, las ausencias de este periodo y sus
recuperaciones, y al lado su contacto, su invitación y sus pausas.
**Estadísticas** muestra, para un periodo o para todos, su asistencia, sus
ausencias (a tiempo y fuera de plazo), las plazas libres que ha cubierto y las
recuperaciones disponibles; su asistencia clase a clase y semana a semana; las
plazas libres que cubrió; y cuánto lleva del límite de ausencias de la escuela
(«3 de 5»), si has puesto uno. **Insignias**, si tienes los logros
encendidos, tiene sus insignias y su racha. **Histórico** guarda lo que ya
pasó: los niveles por los que ha pasado en cada rol y cada periodo anterior,
del más reciente al más antiguo, con las clases en las que estuvo, sus
ausencias (plegadas) y un enlace a las estadísticas de ese periodo.

Cuando alguien deja la escuela, pulsa **Dar de baja** en su ficha. Sale de todas
sus clases desde la próxima fecha, así que ya no cuenta en las listas, el
equilibrio ni las estadísticas, se liberan las plazas libres que hubiera cogido,
sale de las listas de espera, y no puede entrar ni ser inscrito. Su historial se
conserva. Si vuelve, pulsa **Reactivar** e inscríbelo de nuevo en sus clases.

Las **pausas** (en la página del alumno) son para una lesión o un viaje
largo: indica el primer día, el último si lo sabes y un motivo que solo ven
los gestores. En esas fechas el alumno no aparece en las listas de sus
clases, su plaza queda libre para otros y nada cuenta a favor ni en contra:
no da recuperaciones, el límite de ausencias, las semanas seguidas y las
insignias se saltan esas fechas, y no puede avisar de ellas (su calendario
dice **En pausa**). Si había cogido plazas libres en esas fechas, las pierde y
recibe un aviso que dice cuáles. Cambia o borra una pausa cuando quieras.

**Importar** añade muchos alumnos a la vez desde una hoja de cálculo guardada
como CSV (Excel y Google Sheets lo permiten), con su nombre, correo y, si
quieres, teléfono. La aplicación adivina qué columna es cada una (puedes
cambiarlo), te enseña lo que va a añadir y se salta las filas con errores o con
correos que ya existen. Después puedes enviar las invitaciones a todos los
importados.

## Inscripciones

Elige el periodo y abre una clase para ver quién está inscrito y con qué rol.
Con **Añadir alumno** lo inscribes. En rojo salen las clases en pareja con
distinto número de _leaders_ y _followers_. Si una clase tiene límite (la
capacidad de su sala, o su propio número en **Alumnos por clase**, en el
formulario del periodo), muestra sus plazas ocupadas ("8 de 40 plazas"),
marcadas cuando está llena. Siempre puedes añadir más alumnos: entonces dice
cuántos hay de más ("42 alumnos, 2 por encima del límite de 40").

**Cuando alguien pregunta por una clase**, usa **Buscar sitio en una clase**,
encima de la lista: elige su nivel y su rol. Primero salen las clases a las que
les falta ese rol, después las que tienen sitio, las que tienen sitio pero
dejarían a alguien sin pareja, y las llenas. Una clase sin límite nunca cuenta
como llena. **Ver todas** vuelve a los días de la semana.

**Cuando la clase está llena**, hay una **Lista de espera**. Cada clase tiene la
suya, debajo de sus alumnos, y no es de un periodo concreto: quien espera sigue ahí
tanto si alguien se va durante este periodo como si queda una plaza para el siguiente.

En las clases en pareja, la mitad de las plazas son para _leaders_ y la otra
mitad para _followers_, así que una clase puede estar llena solo para un rol. En
una clase para 20 con 10 followers y 8 leaders, los followers pueden apuntarse a
la lista de espera mientras aún quedan plazas para leaders. Si el número es
impar, la plaza de más es para cualquiera de los dos roles. Las clases sin roles
están llenas cuando llegan a su límite.

- Los alumnos se apuntan desde **Mis clases**, con **Esperar plaza en una clase
  llena**. **Añadir a la lista de espera** lo hace por ellos, también en una clase
  con plazas: por ejemplo, si ya sobra un leader.
- Cuando queda una plaza, **Requiere atención**, en Hoy, lo dice, con cuántos
  esperan, y te lleva a la clase. Nadie recibe la plaza de forma automática.
- Tú decides para quién es. La lista va del primero que llegó al último, con el
  rol y el día en que se apuntó cada uno. **Dar plaza** lo inscribe desde la
  próxima fecha de la clase en el periodo que elijas, y lo saca de la lista. Con
  **Avisar al alumno** marcado, le decimos que tiene plaza, y cuándo y dónde es
  la clase.
- Para el periodo siguiente, quien está en la clase hasta el final de este
  conserva su plaza, salvo que lo hayas marcado como **No sigue** en **Cambio de
  periodo** o que solo esté en otras clases del periodo nuevo. La lista dice
  cuántas de las plazas se guardan para ellos.
- Dar una plaza para el periodo siguiente no dice nada de las otras clases del
  alumno: marca en **Cambio de periodo** si sigue, como con los demás.
  Si la clase nueva sustituye a la que tenía, marca **No sigue**: conserva la plaza.
- **Quitar de la lista** (la cruz) no avisa a nadie. Inscribir a alguien en la
  clase de cualquier otra forma también lo saca de la lista.

Encima de las clases, **Solo con lista de espera** deja las que alguien espera.
Una clase sin límite nunca está llena, así que los alumnos no pueden apuntarse a
su lista y nada avisa de que tiene plaza.

Si prefieres decidir tú quién entra en las listas, apaga **Los alumnos pueden
apuntarse a las listas de espera** en **Ajustes > Normas de la escuela**. Entonces
solo tú añades gente. Quien ya está en una lista sigue en ella y puede salir.

Cada inscripción tiene un primer y un último día, que por defecto son los del
periodo. Quien entra a mitad empieza el día en que lo añades (o el siguiente
día de clase si la de hoy ya ha empezado). Quien quitas sale desde la
siguiente fecha de la clase, y las fechas pasadas conservan la lista que
tenían. Cambiar el rol de un alumno a mitad de periodo funciona igual. Pulsa
el botón del calendario de una inscripción (**Fechas en la clase**) para
cambiarlas a mano. El rol, las fechas y la forma de pago también se cambian
desde la ficha del alumno, en cada una de sus clases. Al inscribir, el rol
empieza con el que suele bailar ese alumno; si no se sabe, lo eliges tú.

**Cambiar de clase.** Para pasar a alguien de una clase a otra, pulsa **Cambiar
de clase** (las dos flechas) en esa clase de su ficha y elige la nueva. Sale de
una y entra en la otra desde la próxima fecha de cada una, con la misma forma de
pago. Si ya está en la clase de antes en los periodos siguientes, también cambia
en ellos, salvo que quites la marca. Su pareja se queda donde estaba. Con
**Avisar al alumno** marcado, recibe un aviso con la clase nueva, el
día, la hora, la sala y su primera fecha.

Si el periodo tiene más de una forma de pago, cada alumno de la lista muestra
la suya bajo su nombre (por ejemplo **Por trimestre**) y la puedes cambiar ahí.
Cada forma de pago lleva al lado lo que cuesta esa clase.
Al inscribir desde la ficha de un alumno la eliges en **Forma de pago**; quien
añades desde la lista de la clase empieza con la del periodo. Al copiar de
otro periodo cada alumno conserva la suya si el nuevo periodo la ofrece.

**Parejas.** En las clases en pareja puedes inscribir a dos personas juntas, o
unir a dos que ya están. Es solo para esa clase: el mismo alumno puede tener
otra pareja en otra clase, o ir por su cuenta.

- Para añadir a los dos a la vez, pulsa **Con pareja** debajo del buscador y
  elige a la segunda persona. En la ficha de un alumno, **Pareja (opcional)**
  hace lo mismo.
- Para unir a alguien que ya está en la clase, pulsa el botón de las personas en
  su fila. Si su pareja aún no está en la clase, también se la inscribe.
- Cada uno muestra **Con** y el nombre de su pareja. Púlsalo, o pulsa el
  botón de las personas, para **Intercambiar sus roles** o **Deshacer la
  pareja**; los dos siguen en la clase.
- Una pareja no puede ser de dos _leaders_ ni de dos _followers_. Al cambiar el
  rol de uno, la aplicación ofrece intercambiar los dos.
- Al sacar a uno, marca la casilla para sacar también a su pareja. Si no, la
  pareja sigue en la clase por su cuenta y recibe un aviso.
- Los cambios cuentan desde la próxima fecha de la clase; las ya dadas conservan
  las parejas que tenían. **Copiar de otro periodo** mantiene la pareja cuando
  siguen los dos.

Cada uno conserva su propia inscripción: sus fechas, forma de pago, ausencias y
recuperaciones. Lo que paga una pareja está en **Escuela**, en los precios del periodo.

**Peticiones de pareja.** Los alumnos pueden pedir pareja ellos mismos, desde
**Mis clases**, con el correo de la otra persona. Esa persona dice sí o no en la
aplicación y después decides tú: las peticiones están en **Hoy**, debajo de
**Requiere atención**, y arriba en **Inscripciones**. **Aprobar** los une,
inscribe a quien aún no esté en la clase y avisa a los dos; **Rechazar** te lo
pregunta antes y les avisa de que la escuela no ha aprobado la pareja. Si la
otra persona aún no ha contestado, el botón dice **Aprobar sin su respuesta** y
te lo pregunta antes: úsalo si te lo ha dicho en persona. Si ningún alumno tiene
ese correo solo lo ves tú; a quien lo pidió solo se le avisa si la rechazas.
Mientras no la apruebes, quien dijo que sí puede cambiar a no, y quien la envió
puede retirarla: la otra persona recibe un aviso, también cuando la respuesta es
no. Si alguien deja la clase, lo que había pedido allí se retira. Si el periodo
termina antes, la petición caduca y quien la envió lo ve en su inicio.

Si prefieres unir tú las parejas, apaga **Los alumnos pueden elegir pareja** en
**Ajustes > Normas de la escuela**. Los alumnos ya no pueden pedirla y las unes
tú como se explica arriba. Las peticiones ya enviadas se pueden contestar y
aprobar igualmente.

**Tablón de anuncios.** En su menú, los alumnos pueden buscar con quién apuntarse
a una clase o gente con quien practicar fuera de ellas: una persona, varias, u
otras parejas si ya tienen la suya, en estilos en pareja o individuales. Un
anuncio se hace solo eligiendo opciones (la clase, o el estilo, el nivel, los
días, las horas y para qué, por ejemplo crear una coreografía), así que nadie
puede escribir mensajes y no tienes nada que supervisar. Los demás ven un nombre
de pila y lo elegido. Cuando alguien pulsa **Me interesa**, quien puso el anuncio
recibe su nombre y dice sí o no, a cuantas personas quiera. Si dice que sí, la
otra persona recibe su correo y se organizan entre ellos; si no, nadie recibe
ningún correo. El tablón no inscribe a nadie: cuando dos personas lo han
decidido, te lo dicen. Los anuncios para una clase se quitan al terminar su
periodo y los de practicar, a los 60 días. Si no quieres el tablón, apaga **Los
alumnos pueden usar el tablón de anuncios** en **Ajustes > Normas de la escuela**.

**Cambio de periodo.** El botón con ese nombre, aquí y en **Escuela > Periodos**,
abre una guía del periodo que termina al siguiente. **Requiere atención**, en
Hoy, lleva a ella desde cuatro semanas antes del final (desde la mitad del
periodo, si es más corto) hasta que el nuevo lleva una semana, mientras quede
algo por hacer. Tiene cuatro pasos; los que están hechos se quedan en una línea
con una marca, y puedes volver a abrir cualquiera:

1. **El periodo nuevo.** Créalo aquí si aún no existe. Empieza con los precios y
   los alumnos por clase del último.
2. **¿Quién sigue?** Marca a cada alumno con **Sigue** o **No sigue** según lo
   que te diga; pulsa otra vez para quitar la marca. Quien ya tiene una clase en
   el periodo nuevo cuenta como que sigue, salvo que esa plaza venga de una lista
   de espera y le queden otras clases por renovar. **Enviar recordatorio** escribe a los
   que no tienen respuesta, y en cada uno sale el día del último. A quien está
   marcado con «No sigue» no le llegan más. Los alumnos no ven nada de esto.
3. **Inscribir a los que siguen.** Con un botón se inscribe a todos los marcados
   que aún no están en el periodo nuevo: mismas clases, rol, pareja y forma de
   pago. Antes te dice qué clases pasarían de su límite, y por cuántos. A quien
   estaba en una clase que ya no se da hay que inscribirle a mano en otra. Si a
   alguien no se le ha podido inscribir, por ejemplo porque dos de sus clases
   son ahora a la misma hora, la aplicación lo dice, con el motivo.
4. **Repasar las clases.** Las que están desequilibradas, tienen menos de 4
   alumnos o más que su límite, y las peticiones de pareja por
   responder, cada una con su enlace. También quién se apuntó a otra clase
   después de que lo inscribieras en el periodo nuevo: esa clase no está en su
   periodo nuevo hasta que lo inscribas en ella.

Para copiar las inscripciones de un periodo sin las marcas, elige el nuevo y usa
**Copiar de otro periodo**. Ves a los alumnos activos que seguían en una clase
al final del periodo anterior, con sus clases y una casilla cada uno, y solo se
inscribe a los que marques. Si el periodo nuevo está vacío empiezan todos
marcados. Si ya hay gente apuntada, los que aún no están salen aparte y sin
marcar, para que no inscribas a quien no ha confirmado. Si el periodo ya ha
empezado, entran desde la próxima fecha de cada clase. A quien no se le ha
podido inscribir, por ejemplo porque dos de sus clases son ahora a la misma
hora, lo ves en una lista con el motivo. Después ajusta las altas y bajas.

## Ausencias y recuperaciones

Los alumnos avisan desde su calendario con **No puedo ir**. Si avisan con
tiempo, ganan una **recuperación**. El plazo se elige en **Ajustes > Normas
de la escuela** (**Horas de aviso para recuperar**, de 2 a 24 antes de la clase).

- Un aviso a tiempo se puede retirar hasta que termina el plazo. Cuando su
  recuperación ya está marcada como usada, solo puedes quitarlo tú. Lo mismo
  pasa si usó la recuperación antes de ganarla: su próximo aviso a tiempo la
  compensa, y la aplicación se lo dice antes de avisar.
- Un aviso fuera de plazo se guarda, pero no da recuperación.
- Tú puedes anotar o quitar una ausencia en cualquier momento en la lista de
  asistentes de una fecha de clase, con **Anotar ausencia** y **Quitar
  ausencia** (por ejemplo si un alumno te avisa por teléfono). La aplicación
  te pregunta antes si el aviso lo dio el propio alumno, si ya usó su
  recuperación, si alguien ha cogido su plaza o si no se podría volver a anotar
  igual: era a tiempo y ahora contaría como fuera de plazo, o la clase está
  cancelada.
- El profesorado puede anotar, antes de la clase, la ausencia de un alumno que se
  lo dice en persona. Cuenta como si avisara el alumno en ese momento.
- Con **Voy a estar fuera**, un alumno elige dos fechas y avisa de una vez de
  todas sus clases entre ellas. Ve cuáles son a tiempo y puede desmarcar alguna.
  Son avisos normales: cuentan para el máximo por periodo. Para una lesión o un
  viaje largo, una pausa suele ser mejor.

**Cuando quien avisa tiene pareja en esa clase**, su pareja recibe un aviso y
lo ve en la aplicación, y también si el aviso se retira. A la pareja se la sigue
esperando; si prefiere no venir, da su propio aviso. De una pausa se le dicen
las fechas, nunca el motivo, y se le avisa también si las fechas cambian o la
pausa se borra. Marcar quién no vino no avisa a nadie.

La aplicación lleva la cuenta de las recuperaciones ganadas y usadas. Cuando un
alumno recupera una clase (por ejemplo yendo a otra), tú la marcas como usada en
la ficha del alumno, con la fecha (hasta el final del último periodo que hayas
creado) y una nota. Se puede deshacer. Los alumnos ven sus recuperaciones, pero
no pueden marcarlas. Cómo se recuperan las clases lo decide la escuela.

Cuando la escuela cancela una clase, a mano o por un festivo, nadie falta a ella:
un aviso dado a tiempo para esa clase deja de ser una recuperación. La lista de
recuperaciones lo explica, con la clase y el motivo, hasta un mes después.

**Plazo para usar una recuperación**, en **Ajustes > Normas de la escuela**,
fija cuánto dura una recuperación desde la clase que se faltó (de 1 a 12
semanas). Está desactivado (**Sin límite**) hasta que lo eliges. Una
recuperación que no se usa en ese tiempo se pierde. Los alumnos ven la norma,
el último día de cada recuperación y, cuando quedan menos de dos días, un
aviso para que hablen con la escuela.

**Máximo de ausencias por periodo**, en **Ajustes > Normas de la escuela**,
limita cuántas ausencias puede avisar un alumno en un periodo, sumando todas
sus clases. Está desactivado (**Sin límite**) hasta que eliges un número. Los
alumnos que llegan al límite ven por qué ya no pueden avisar; tú sí puedes
seguir anotando ausencias.

## Plazas libres

En las clases en pareja, cuando termina el plazo de aviso y una clase se queda
con menos _leaders_ que _followers_ (o al revés), se abren **plazas libres**
para el rol que falta. Las ven los alumnos de la misma disciplina que están en
ese nivel o en uno superior, que bailan ese rol en alguna de sus clases y que no
están en pausa. El primero que la coge se la queda, y puede liberarla si cambia
de idea.

- Actívalas o desactívalas para toda la escuela en **Ajustes > Normas de la
  escuela**.
- Ahí eliges también a partir de cuántas se ofrecen: con **2 leaders o
  followers**, si solo falta uno no se abre nada ni se avisa a nadie, pero tú
  sigues viendo quién falta y puedes añadir a alguien. Cuando se coge la primera,
  las demás siguen abiertas.
- Bloquéalas en una clase (en el formulario de la clase semanal) o en una
  fecha (en el menú **Más** de esa fecha).
- En la página de la sesión, quien cubre una plaza sale resaltado con la
  etiqueta **Plaza libre**, junto a los alumnos de su mismo rol, con su nivel
  (y si es un nivel superior al de la clase). Desde ahí puedes liberar su
  plaza. **Hoy** también los muestra en la tarjeta de cada clase.
- Quien cubre una plaza cuenta como que viene: con 12 inscritos, uno que no
  puede ir y otro que cubre, verás **12/12**, y que uno de ellos es de plaza
  libre. En el calendario semanal lo dice un rayo junto a la cifra. Si con las
  plazas libres viene más gente de la inscrita, verás solo cuántos vienen.
- Los alumnos pueden pedir, clase por clase o para todas a la vez, que se les
  **avise cuando haya plaza** en una clase que podrían cubrir (en **Plazas
  libres**; desactivado por defecto): con una notificación en el móvil, por correo
  o de las dos formas. Para estos avisos hace falta la tarea programada que explica
  la guía de instalación. A quien llega tarde se le dice que la plaza ya no está.
- La escuela de ejemplo incluye una clase que empieza en unas horas con plazas
  libres abiertas y una ya cubierta, para que veas cómo funciona.

## Hoy

Es lo primero que ves al entrar. En el móvil va en este orden:

- **Requiere atención**: clases cuyo profesor no puede ir, clases a las que les
  falta un rol o con alumnos que no tienen ninguno, avisos de ausencia fuera de
  plazo, plazas libres que nadie ha cogido, clases con una plaza que espera
  alguien de la lista de espera, invitaciones pendientes y si el correo no está
  configurado. Cada clase ocupa una sola línea, las de hoy primero, y **Ver
  todo** muestra el resto. Pulsa una línea para ir a resolverla. Si no hay nada,
  lo dice.
- **Peticiones de pareja**, cuando hay alguna: apruébalas o recházalas ahí mismo.
  Más en **Peticiones de pareja**, en Inscripciones.
- **Hoy**: una tarjeta por clase con cuántos vienen, el equilibrio entre
  _leaders_ y _followers_, su estado y quién cubre plazas libres. Cuando la
  clase ha terminado, la tarjeta lo dice, con cuántos vinieron.
- **Se están alejando**: alumnos que podrían estar a punto de dejarlo, cada uno
  con el motivo: han faltado a sus últimas 3 clases o más, han venido a muchas
  menos clases en las últimas 4 semanas que en las 4 anteriores, aún no están en
  el próximo periodo cuando empieza en menos de 14 días (una vez que una cuarta
  parte del alumnado está ya en él), o estuvieron en el periodo anterior y no en
  este. Escríbeles o llámales desde ahí; **Ya he contactado** los quita de la
  lista durante un mes, y **Deshacer**, en el mensaje que sale después, los
  devuelve a ella. Los alumnos en pausa no salen, ni por no estar en el
  próximo periodo quien ya tiene respuesta en **Cambio de periodo**.
- **Próximos días**: los siete días siguientes, una línea por clase; un
  festivo ocupa una sola línea.

Pulsa una clase para abrir su página.

## Estadísticas

Las estadísticas tienen dos pestañas: **Asistencia** e **Ingresos**.

Elige un periodo para ver la asistencia, las ausencias (a tiempo y fuera de
plazo) y las plazas libres cogidas. La gráfica **Asistencia por semana**
muestra cómo va el periodo, con las plazas libres cogidas cada semana como
barras; pasa el ratón por un punto para ver las cifras.

Debajo, todas las listas son el mismo tipo de tabla: asistencia por clase
(primero lo más flojo, con su día, su hora y cuántos alumnos tiene), **Asistencia de alumnos** (primero
quien tiene más ausencias, con las plazas libres que ha cogido cada uno) y
**Alumnos inscritos por periodo**, que en las clases en pareja también cuenta los leaders y followers
del periodo (y quien baila ambos roles). En todas:

- La columna **#** es la posición. Los alumnos con la misma cifra comparten
  el número (1, 2, 2, 4).
- Haz clic en el título de una columna para ordenar por ella; otro clic
  invierte el orden.
- Cada clase, alumno y fecha es un enlace: una clase abre sus estadísticas,
  un alumno las suyas y una fecha esa clase.
- La lista de alumnos muestra los diez primeros; con **Ver todo** aparecen todos
  con su asistencia.
- Con **Descargar CSV** obtienes los datos para abrirlos en Excel o similar.

Las estadísticas de una clase muestran el periodo fecha a fecha, cada alumno
inscrito con su propia asistencia y quién vino de otras clases a cubrir
plazas libres.

Cuando una clase ya ha empezado, su página añade **Cómo fue**: su asistencia
junto a la media de la clase en el periodo y su puesto entre las fechas del
periodo, las ausencias a tiempo y fuera de plazo, los leaders y followers que
vinieron, las plazas libres que se abrieron, se cogieron y quedaron vacías, y
una pequeña gráfica de las fechas del periodo con esta marcada: haz clic en
otra fecha para abrirla. **Fecha anterior** y **Fecha siguiente**, arriba,
también recorren la clase.

La pestaña **Estadísticas** de un alumno tiene la misma gráfica semanal, con
las plazas libres que cubrió como barras.

**Ingresos** muestra lo que deberían pagar los alumnos en un año, según los
precios de cada periodo y quién está inscrito. La aplicación no cobra: es una
previsión para planificar, no una contabilidad.

- Arriba, lo previsto en el año, la media al mes y lo de este mes.
- **Ingresos por mes**: cada precio cuenta en el mes que cubre. Un precio por
  periodo o por trimestre se reparte entre sus días, así que cuenta en cada
  uno de sus meses; uno por clase cuenta en el mes de cada fecha, sin
  las fechas en que el alumno está en pausa. Quien entra o sale a mitad de
  periodo paga la parte que está inscrito. Encima, una línea
  con sus propios números muestra los alumnos inscritos cada mes, para ver si
  los ingresos cambian por los alumnos o por los precios. Cada barra se divide
  por disciplina, con un color cada una; al pasar el ratón ves lo de cada
  disciplina.
- En un periodo que aún no ha empezado, lo **confirmado** (quien ya está
  inscrito) y lo que está **sin confirmar** salen siempre por separado. Sin
  confirmar están los alumnos del periodo anterior que aún no han renovado,
  contados como si siguieran en su clase: rayados encima de las barras, con una
  línea discontinua sobre la de los alumnos y en su propia columna en las tablas.
  Al renovar pasan a confirmado; no cuentan los que marques con **No sigue** en
  **Cambio de periodo**. Cuando empieza el periodo, solo cuenta quien está
  inscrito.
- Cada alumno cuenta con su forma de pago: quien paga el trimestre de una vez
  cuenta a su precio, repartido entre los meses del trimestre.
- **Por disciplina** ordena las disciplinas por lo que traen en el año, para
  ver cuál es más rentable.
- Debajo, los ingresos por periodo y por clase (primero la que más trae). Cada
  periodo muestra sus precios, cuántos pagan de cada forma, cuántas parejas hay,
  sus alumnos y sus inscripciones: un alumno que va a tres clases es 1 alumno
  con 3 inscripciones. Mientras solo uno de una pareja ha renovado, los dos
  cuentan al precio para dos, hasta que marques que el otro no sigue. Un aviso
  indica las inscripciones en periodos sin precio, que no cuentan.
- Los **visitantes** cuentan como ingreso confirmado el día en que vienen. Cada
  periodo dice cuántos vinieron y lo que aportan, y cada clase cuántos; no están
  entre sus alumnos. Un aviso indica los que no tienen precio.
- **Alumnos que más aportan**: los diez que más deberían pagar en el año o en el
  periodo que elijas (un periodo cuenta entero, también sus días de otro año),
  con sus inscripciones y su asistencia. Las parejas cuentan la mitad cada uno.
  **Podría dejarlo** marca a quien quizá se esté alejando ahora, con el motivo.
  Con **Dar una insignia** (la estrella) le das una de las de la escuela; ve la insignia y tu
  nota, nunca esta lista ni lo que aporta. Solo la ven los gestores, no los
  profesores.
- **Descargar CSV** da los meses y las clases del año.

## Progreso e insignias

Cada alumno tiene una página **Progreso**, como la de una aplicación de
gimnasio, en dos partes. El panel oscuro de arriba es el periodo que elige
(este periodo, este año o desde siempre): cuántas clases ha bailado, el
tiempo en la pista, qué estilos y roles baila y, en un periodo, la
comparación con el anterior. Debajo está **Tu recorrido**, que no cambia con
el periodo: un calendario de las últimas 12 semanas y las clases por semana
(cada estilo con su color, que se nombra al lado), **Mis niveles** y sus
mejores marcas. Habla siempre de lo bailado, nunca de lo faltado. Esta
página está siempre, también con los logros apagados.

**Mis niveles** dice a cada alumno dónde está en cada estilo y, donde se
baila en pareja, en cada rol por separado: alguien puede ser avanzado de
leader y estar empezando de follower. Cada rol muestra los niveles del estilo
como una escalera rellena hasta el suyo, desde cuándo está en él y los
niveles por los que pasó antes. El nivel sale de las clases en las que le
tienes apuntado: en cada rol es el más alto de sus clases de hoy, y quien
baila **ambos roles** en una clase cuenta en los dos. Un estilo que ya no
baila sigue ahí, con el nivel más alto al que llegó y la nota **Ahora no lo
bailas**. Las plazas libres que cubre en otro nivel no cuentan. Lo ve también,
más corto, en **Mi perfil**.

Los **logros** añaden insignias que los alumnos ganan solos. No hay puntos ni
clasificaciones: nadie se compara con nadie, y solo ven las insignias cada
alumno y la escuela. Hay seis grupos:

- **Venir a clase**: clases bailadas (1, 10, 25, 50, 100, 250 y 500) y
  periodos redondos (bailar 9 de cada 10 clases de un periodo de 8 o más).
- **Constancia**: semanas seguidas bailando (4, 8, 12, 26 y 52) y meses
  completos.
- **Compañerismo**: cubrir plazas libres, avisar siempre a tiempo durante un
  periodo y recuperar clases.
- **Explorar**: un segundo y un tercer estilo, bailar de leader y de follower,
  y algunas insignias sorpresa que no se anuncian.
- **Crecer**: empezar un nivel más alto en un estilo.
- **Fidelidad**: periodos y años en la escuela.

**Avisar a tiempo nunca cuesta nada.** Una semana sin clase (festivos, entre
periodos) no cuenta. Una semana perdida habiendo avisado a tiempo deja la
racha **en pausa**: ni crece ni se pierde, hasta tres semanas así seguidas.
Solo la corta faltar sin avisar o avisar fuera de plazo. Cubrir una plaza o
usar una recuperación esa semana la salva, y una clase avisada a tiempo y
recuperada en el mismo mes o periodo cuenta como bailada para el mes completo
y el periodo redondo.

Las insignias no se quitan nunca, aunque luego se corrija una ausencia. La
primera vez que un alumno entra, recibe de golpe las que ya se había ganado,
con su fecha real. No se envían correos ni recordatorios: la celebración sale
dentro de la aplicación, una vez.

Lo que decides tú:

- **Ajustes > Normas de la escuela > Logros e insignias**: un interruptor
  para todo y uno por grupo. Al apagarlo, desaparece todo lo de logros para
  alumnos; lo ganado se guarda y vuelve si lo enciendes otra vez.
- **Escuela > Insignias**: las insignias propias de la escuela, que entregas
  a mano (alumno del mes, equipo del festival...). Elige nombre, descripción,
  dibujo y color, y dásela a un alumno o a toda una clase, con unas palabras
  si quieres. **Retirar** se la quita a alguien; eliminar la insignia se la
  quita a todos. Arriba ves cuántos alumnos han ganado una insignia en 30
  días y cuántos llevan 4 semanas seguidas o más.
- **La página de un alumno > Insignias**: sus insignias y su racha, y
  **Dar una insignia**.

Cada alumno puede apagar **Mostrar logros** en **Mi perfil** si no le
apetece; tú sigues viendo sus insignias.

## Retos y objetivos

Los **retos** (en **Escuela > Retos**) son objetivos que toda la escuela, o
una clase, alcanza en grupo, como «1.000 clases juntos en enero». Elige un
nombre, las clases que bailar en grupo, las fechas y quién participa.
Cuentan las clases bailadas, las plazas libres cubiertas y, para toda la
escuela, las recuperaciones usadas. El alumnado ve el total y su parte en
su Inicio y en Progreso desde una semana antes de empezar hasta dos semanas
después de terminar. No se compara a nadie.

En su página de **Progreso** cada alumno puede ponerse un **objetivo** para
el periodo (cuántas clases quiere bailar); el anillo se va llenando hacia
él. Solo lo ve el alumno.

Cerca del final de cada periodo (desde dos semanas antes hasta un mes
después), su Inicio le ofrece **su periodo en una imagen**: una imagen con
los colores de la escuela con sus clases, su tiempo en la pista, su estilo
favorito, su mejor racha y sus insignias, para compartirla o guardarla. Se
dibuja en su móvil: no se envía a ningún sitio.

## Eventos

**Eventos** es para todo lo que va más allá de las clases semanales: sociales,
fiestas, prácticas, talleres, festivales, clases abiertas, charlas y
actuaciones. Alumnos y profesorado los ven en su propia sección **Eventos** y
los próximos en su Inicio.

**Añadir evento** abre una página con el formulario a la izquierda y, a la
derecha, la tarjeta que verán los alumnos. Un evento tiene:

- un **nombre**, un **tipo** (da el icono y el color), una **frase corta** y
  una **descripción** (las direcciones web se convierten en enlaces);
- un **cartel**: cualquier imagen PNG, JPEG o WebP, también una foto del
  móvil; se hace más pequeña en tu ordenador antes de enviarla. Sin cartel, la
  tarjeta muestra el color y el icono del tipo;
- sus **fechas**: un día, varios, o varios días seguidos como un festival de fin
  de semana (**Último día**), cada una con horas opcionales (el final puede ser
  pasada la medianoche, hasta 12 horas después; si dura más, pon el último día),
  una nota como «Con DJ invitado» y **Esta fecha se cancela**. Sin fechas, los
  alumnos ven **Fechas por anunciar**. **Repetir…** añade fechas cada semana,
  cada dos semanas o cada mes el mismo día de la semana (el segundo viernes, el
  último domingo…) hasta el día que elijas; son fechas normales que luego puedes
  mover o quitar una a una;
- el **lugar**: una sala de la escuela, u otro sitio con su nombre, dirección y
  enlace al mapa (sin enlace, los alumnos tienen una búsqueda de la dirección
  en el mapa);
- el **precio** tal como quieras que se lea («5 € anticipada, 8 € en
  puerta»), **para quién** y **con** quién (DJ, banda, profes);
- el **enlace para apuntarse o comprar entradas**: tu propio formulario o
  página de entradas. Los alumnos se apuntan allí; el botón dice
  **Apuntarme**, **Entradas** o **Más información**. Puedes añadir otro enlace
  con su propio nombre (un horario en PDF, una lista de canciones).

Un evento nuevo es un **borrador** que solo ven los gestores.
**Publicar** lo muestra a alumnos y profesorado; **Cancelar el evento** lo deja
en su lista marcado como cancelado; **Publicar de nuevo** lo recupera.
**Duplicar** copia un evento (sin sus fechas) como un borrador nuevo, y
**Eliminar** lo quita para todos.

Mientras rellenas las fechas, la página avisa (sin impedirte guardar) cuando
una fecha cae en un festivo de la escuela o la sala tiene clase u otro evento a
esa hora.

Los alumnos reciben un aviso solo si marcas **Avisar a los alumnos** antes de
publicar, cancelar o cambiar fechas. Cada alumno puede
desactivar estos avisos en **Mi perfil**.

Los eventos salen también en el **Calendario** (en la sala que estás viendo;
los de fuera, en **Todas las salas**), en **Hoy** y en el **enlace de
calendario** de alumnos y profesorado (cada persona puede quitarlos en **Mi
perfil**). Publicar, cancelar y eliminar eventos queda en la **Actividad**.
Los alumnos ven los eventos pasados durante 30 días después de su última
fecha.

## Notas de clase

El profesorado y los gestores pueden escribir lo que se ha visto en una clase,
en su fecha: los pasos, la música, qué practicar. Abre la fecha de la clase
(desde **Calendario** u **Hoy**) cuando haya empezado y pulsa **Escribir
notas**. Con **Editar las notas** se cambian, y desde la misma ventana se
eliminan. Las notas pueden tener hasta 2.000 letras; si las tuyas pasan, el
formulario dice por cuántas y conserva tu texto hasta que lo acortes. Si dos
personas escriben a la vez, la aplicación avisa a la segunda en lugar de perder
el texto de la primera.

Las leen en su sección **Resúmenes** los alumnos de la lista de esa fecha,
también los que faltaron, y quien cogió una plaza libre. No hay que activar nada,
no se envía ningún correo y las notas no caducan.

## Vídeos resumen

El profesorado y los gestores pueden añadir un vídeo corto a una fecha de
clase cuando ha terminado, con lo que se ha visto. Los alumnos de esa clase lo
ven en su sección **Resúmenes**, para repasar o para ponerse al día si faltaron.
Es opcional: actívalo en **Ajustes > Resúmenes**; una fecha sin vídeo se ve igual
que siempre.

Para añadirlo, abre la fecha de la clase (desde **Calendario** u **Hoy**) y pulsa
**Añadir un vídeo**. Elige un vídeo del móvil o del ordenador, escribe unas notas
si ayudan («Swingout desde cerrado y luego el giro nuevo») y pulsa **Publicar**.
La aplicación hace el vídeo más ligero en ese mismo móvil u ordenador y después
lo envía: deja la página abierta hasta que termine. Si se corta la conexión,
sigue por donde iba. Un vídeo puede durar hasta 5 minutos. En el mismo sitio se
ve después el vídeo, con **Cambiar el vídeo** y **Eliminar el vídeo**. Si la
fecha tiene notas, se quedan aunque el vídeo se vaya.

- **Quién lo ve**: los alumnos de la lista de esa fecha, también los que
  avisaron de que no iban o estaban en pausa, y los que cogieron una plaza
  libre. El profesorado ve los de las clases que ve, y los gestores todos.
- **Cuánto tiempo se guarda**: 60 días después de la clase, o 30, 90 o 180 si
  lo eliges. Después se borra. Con **Sin fecha de caducidad** los vídeos se
  quedan hasta que alguien los elimine. El cambio vale también para los vídeos
  que ya estaban: si vuelves a un número de días, los más antiguos se borran.
- **Espacio**: un vídeo de 3 minutos ocupa unos 60 MB de tu hosting. Tú decides
  cuánto pueden ocupar entre todos; cuando se llena no se pueden añadir más, y
  nada se borra antes de tiempo.
- **Copias**: las copias de la base de datos no incluyen los vídeos. Si
  recuperas una copia y un vídeo ya no está, los alumnos no lo ven y a ti te sale
  marcado, para cambiarlo o eliminarlo. Los vídeos añadidos después de esa copia
  se guardan 30 días, así que al recuperar la copia más nueva vuelven a salir.

**Personas en cámara.** La escuela es responsable de tener permiso de todas las
personas que salen en un vídeo. Lo más seguro es grabar solo a los profesores.
Acuerda las normas con tu profesorado antes de activarlo, pide el consentimiento
por escrito y ten especial cuidado con los menores: tienen que aceptar sus padres
o tutores. No hay botón de descarga, pero nadie puede impedir que un alumno grabe
su pantalla.

## Ajustes

Los ajustes tienen seis apartados:

- **Normas de la escuela**: nombre, teléfono y correo para dudas (los ven alumnos y
  profesorado al entrar, nadie más), zona horaria, idioma por defecto, moneda, horas de
  aviso, máximo de ausencias por periodo, plazo para usar una recuperación,
  plazas libres, si los alumnos pueden elegir pareja, apuntarse a las listas de espera y usar el tablón de anuncios, las notificaciones en el móvil, quién puede o debe usar el
  acceso en dos pasos, al cabo de cuánto tiempo se borran los datos de los
  alumnos que se fueron (mira **Datos personales**) y los logros (mira
  **Progreso e insignias**).
  Si cambias la zona horaria, las próximas clases conservan su hora y las que ya
  se dieron salen a otra: la aplicación te avisa antes.
- **Resúmenes**: el interruptor de los vídeos resumen, cuánto tiempo se guardan,
  el espacio que pueden ocupar y el que ocupan, y la lista de vídeos de mayor a
  menor, para eliminar algunos (mira **Vídeos resumen**). Al desactivarlos se
  ocultan, no se borran, y las notas de clase siguen igual.
- **Apariencia**: el estilo de la escuela (todo el aspecto: letras, colores y
  esquinas; no cambia nada más), el logo de la escuela (PNG, JPEG o WebP; se
  reduce solo) y el color de acento de botones y enlaces, o los colores del
  estilo. Se ven en la página de inicio de
  sesión y en el menú de todos. Lo que eliges se prueba en tu pantalla, y una
  barra abajo recuerda que es una **vista previa, sin guardar**: pulsa
  **Guardar** para aplicarlo o **Cancelar** para dejarlo como estaba. **Añadir un
  estilo (ZIP)** instala más estilos, todos los que quieras, y la papelera de
  una tarjeta quita uno que añadiste. La guía **Hacer un estilo** explica cómo
  crear el tuyo. Desactiva **Cada persona elige claro u oscuro** para poner un
  solo modo a toda la escuela, dirección incluida: claro, oscuro o como el
  dispositivo. Si lo activas otra vez, cada persona recupera el que tenía.
- **Correo**: la cuenta de correo, con un botón para enviar un correo de
  prueba, el máximo de correos por hora y por día y la **Bandeja de salida**.
  Los correos a muchas personas (clase cancelada, plazas libres, invitaciones en
  grupo) salen poco a poco, sin pasar de esos máximos, que los proveedores de
  correo suelen limitar (la guía de instalación tiene una tabla). Si aun así el
  proveedor dice que has llegado a su límite, la bandeja se pone en pausa y lo
  intenta otra vez cada hora; mientras tanto no se pierde nada, salvo los
  avisos que ya no sirven. **Probar ahora** termina la pausa. La bandeja muestra los que esperan, los enviados y los que
  fallaron con la respuesta del servidor; **Reintentar los fallidos** los
  vuelve a poner en la cola. Los avisos que llegarían después de empezar la
  clase no se envían (**Demasiado tarde**).
- **Gestores**: las personas que gestionan la escuela. Añade una con su nombre
  y correo, y tu contraseña, y recibirá una invitación; desactiva a quien deje
  la escuela. Después, **Borrar datos personales** elimina lo que la escuela
  guarda sobre esa persona (mira **Datos personales**).
- **Sistema**: el **estado de la instalación** (la aplicación revisa sola el
  HTTPS, los archivos privados, la tarea programada, el correo, si tu dominio tiene SPF y DKIM, las carpetas,
  los archivos secretos, las copias de la base de datos, el espacio en disco, la versión de PHP y su extensión zip, si tu hosting deja salir las notificaciones, y el acceso en dos pasos de los
  gestores, en verde si están bien; **Copiar
  información de diagnóstico** copia las versiones y los últimos errores, sin
  datos de alumnos, para pegarlo en un correo a quien te ayude), la versión
  instalada, las guías, el enlace **Código fuente** (más abajo), **Forzar HTTPS**, las **copias de la base de datos** (se guarda
  una cada día y antes de cada actualización; puedes hacer otra, descargarla o
  recuperarla, siempre con tu contraseña; mira más abajo), la **Actividad** (entradas, contraseñas incorrectas y cambios
  en las copias, el correo, el HTTPS, las contraseñas y los gestores, con
  la dirección desde la que se hicieron; se guarda un año, y cada gestor
  recibe además un correo cuando se descarga una copia, cambia la cuenta de
  correo o se añade o reactiva un gestor) y, si la cargaste, la escuela de ejemplo.
  Una cuenta que pide a la aplicación más de 600 cosas en un minuto tiene que
  esperar al siguiente, y la Actividad lo dice en rojo: puede que alguien esté
  copiando los datos de la escuela con un programa. Nadie que use la aplicación
  se acerca a esa cifra.

**Copias de la base de datos.** La aplicación guarda una cada día y antes de
cada actualización. Conserva las diarias de una semana, las cinco últimas de
las demás y la de antes de la última actualización. Están en el mismo hosting
que la aplicación, así que más o menos una vez al mes pulsa **Descargar** en la
más reciente y guarda el archivo en un sitio privado: contiene los datos de
todos los alumnos. El **estado de la instalación** se pone en ámbar tras 30
días sin descargar ninguna, y en rojo si la copia diaria deja de hacerse. Para
descargar una copia, recuperarla o borrarla se pide tu contraseña, así que no
basta con un ordenador sin bloquear. La guía de instalación explica cómo volver
a montar la escuela en otro hosting a partir de una copia.

**Versiones nuevas.** La aplicación nunca instala sola una versión nueva. Una vez
al día comprueba si la hay, y **Ajustes > Sistema** avisa a los gestores. Si tu
escuela prefiere que no lo haga, desactiva ahí **Comprobar una vez al día si hay
una versión nueva**: la aplicación deja de comprobarlo y de avisar. Es mejor
dejarlo activado, porque las versiones nuevas también corrigen fallos de
seguridad. Cómo instalarlas está en **Actualizar a una versión nueva**, en la
guía de instalación.

**Código fuente.** Twist and Click es software libre, con la licencia MIT: tu
escuela puede usarlo, cambiarlo y compartirlo, y no tiene que publicar sus
cambios. La página de entrada y **Ajustes > Sistema** enlazan a su código; si
no hay dirección, el enlace no aparece. Si tú, o quien te ayude, cambiáis el
código y quieres compartir tu versión, publícala (por ejemplo, en GitHub) y
escribe su dirección en **Ajustes > Sistema > Código fuente**. Quien reciba una
copia del código debe recibir también la licencia, el archivo `LICENSE`.

Cada persona puede cambiar su nombre, su idioma, su contraseña y el tema
(claro, oscuro o como el dispositivo) en **Mi perfil**: en el ordenador, en el
menú de su nombre, abajo a la izquierda; en el móvil, en el menú de arriba a la
derecha (alumnos y gestores lo tienen también en **Más**). El tema no
aparece cuando la escuela pone un solo modo para todos.

La aplicación, sus correos y estas guías están en español, inglés, francés y
alemán. Cada persona usa el idioma que elige, y el idioma por defecto es para
quien no ha elegido.

El **acceso en dos pasos** (en **Mi perfil**) pide, después de la contraseña,
un código de 6 dígitos de una aplicación de autenticación del móvil (Google
Authenticator, Microsoft Authenticator, 1Password…), así que una contraseña
robada no basta para entrar. Se recomienda a todos los gestores, y el
**estado de la instalación** avisa mientras un gestor lo tenga
desactivado. Para que sea obligatorio, actívalo tú y después activa **Exigirlo
a los gestores** en **Ajustes > Normas de la escuela**: un gestor que aún no lo
tenga solo podrá abrir **Mi perfil** hasta que lo active, y ninguno podrá
quitárselo después. Al activarlo, guarda los códigos de recuperación que muestra:
cada uno sirve una vez en lugar del código de la aplicación si pierdes el
móvil. Si pierdes ambos, mira **He perdido el móvil** en la guía de
instalación. Tras cinco códigos incorrectos la aplicación no acepta más durante
un cuarto de hora y avisa por correo a esa persona: si no ha sido ella, que
cambie su contraseña, lo que también quita el bloqueo.

Al principio, los alumnos y el profesorado no lo tienen. Para que puedan usarlo,
activa **Permitirlo a los alumnos** o **Permitirlo al profesorado** en
**Ajustes > Normas de la escuela**; después, quien quiera lo activa en **Mi
perfil**, sin obligar a nadie. Da algo de trabajo: cada persona necesita tener
una aplicación a mano para entrar, y quien cambie de móvil y no tenga códigos
de recuperación se queda fuera hasta que se lo quites. Para eso, pulsa **Quitar
acceso en dos pasos** en la página del alumno, o junto al profesor en
**Escuela > Profesorado**; antes, asegúrate de que te lo pide esa persona. Si dejas de
permitirlo, quien ya lo tenga lo conserva hasta que lo quite, o se lo quites tú.

## Datos personales

La escuela decide qué guarda de cada persona y durante cuánto tiempo; la
aplicación le da los medios. De cada persona guarda su nombre, correo y
teléfono, su rol de baile, sus clases, asistencia, ausencias, pausas,
recuperaciones e insignias, las solicitudes de pareja que hizo, las listas de
espera en las que está, sus anuncios en el tablón y los que le interesaron. Todo está en
la base de datos de la escuela, en su propio hosting: nada va a quienes hacen
la aplicación. Solo las notificaciones, si alguien las activa, pasan por otra
empresa (mira más abajo).

- **Sin detalles médicos.** El motivo de una pausa es para uso de la escuela:
  bastan una o dos palabras, como «Lesión» o «Viaje».
- **Alguien pregunta qué guarda la escuela sobre él o ella.** Su página lo
  muestra: datos, clases, estadísticas e histórico.
- **Alguien pide que se borren sus datos.** Desactiva a esa persona (**Dar de
  baja** en la página de un alumno, **Desactivar** junto a un profesor o un
  gestor), pulsa **Borrar datos personales** y escribe tu contraseña. Su nombre,
  correo, teléfono, notas y solicitudes se borran para siempre, y la cuenta no
  podrá volver a usarse. Las clases que hizo y su asistencia siguen en las
  estadísticas como «Persona eliminada», en el idioma de quien las lee. No se
  puede deshacer.
- **Alumnos que se fueron hace tiempo.** En **Ajustes > Normas de la escuela >
  Datos personales**, elige al cabo de cuántos años la aplicación los borra
  sola. Al principio está desactivado. Cuenta desde su último periodo y desde
  que se les dio de baja, y nunca toca a profesores ni gestores.
- **Visitantes de una sola clase.** Solo se guardan su nombre, su rol, la nota y
  lo que paga, en esa fecha de clase. El nombre y la nota se borran con la misma
  regla que los datos de los alumnos que se fueron, contando desde el día en que
  vinieron; la visita sigue contando, sin nombre. **Quitar**, en la fecha de la
  clase, lo borra todo en el momento.
- **Notificaciones en el móvil.** Están desactivadas hasta que cada persona las
  activa en su navegador. El navegador da entonces a la escuela una dirección en el
  servicio de su fabricante (Google, Apple, Mozilla o Microsoft), y la escuela la
  guarda con el nombre del navegador («Chrome · Android»). Cada notificación llega
  al móvil a través de ese servicio, cifrada: el servicio no puede leerla, pero sí
  ve que tu escuela ha enviado algo a ese móvil y cuándo. La lista de **Avisos**
  se borra a los 30 días. Si tienes un aviso de
  privacidad, menciónalo allí. **Ajustes > Normas de la escuela** las desactiva
  para toda la escuela.
- **Copias.** Una copia de la base de datos hecha antes conserva lo borrado
  hasta que otras más nuevas la sustituyen (una semana en las diarias). Borra
  las copias anteriores en **Ajustes > Sistema**, y las que descargaste, si
  tiene que desaparecer ya. Recuperar una copia anterior no devuelve a una
  persona borrada.
- La **Actividad** anota que se borraron los datos de alguien, y quién lo hizo,
  pero no de quién eran.

## Cómo llegan los avisos

Cuando esta guía dice que alguien recibe un aviso, le llega una notificación al
móvil o al ordenador, un correo o las dos cosas. Cada persona lo elige en **Mi
perfil > Notificaciones**, para cada tipo de aviso:

- **Alumnos**: cambios en sus clases, plazas libres, sus parejas (con las
  novedades del tablón de anuncios), eventos y
  recordatorios de inscripción. Los de parejas y eventos también se pueden
  desactivar.
- **Profesores**: cambios en las clases que dan.
- **Gestores**: profesores que no pueden venir, o que al final sí pueden.

Hasta que activan las notificaciones en algún dispositivo, todo llega por correo.
Cuando las activan, los cambios en las clases y los profesores que no pueden venir
llegan de las dos formas, salvo que quiten una; las plazas libres, las parejas y
los eventos, solo como notificación; y los recordatorios, por correo. Si no se
puede llegar a un móvil, el aviso va por correo.

La campana de arriba abre **Avisos**, con todo lo que se le ha avisado en los
últimos 30 días, fuera por donde fuera. Un punto marca los nuevos. La nota que
escribes al cancelar o mover una clase está ahí entera: la notificación solo dice
que hay una, porque un móvil bloqueado lo puede leer cualquiera. Por lo mismo,
de las parejas solo dice el nombre, sin apellidos.

### Que todo el mundo las use

Cuanta más gente active las notificaciones, menos correos envía tu escuela y antes
se ocupa una plaza libre. La aplicación lo sugiere una vez en **Inicio**, y el correo
de invitación de alumnos y profesores lo menciona. **Ajustes > Normas de la
escuela** dice cuántas personas las tienen. Si quieres explicarlo en clase:

- **En Android**: abrir la página de la escuela en el navegador, pulsar **Activar
  notificaciones** en Inicio o en **Mi perfil** y elegir **Permitir**.
- **En un iPhone o iPad** (iOS 16.4 o posterior): antes hay que poner la página en
  la pantalla de inicio. **Ver cómo** lo enseña paso a paso: compartir, **Añadir a
  pantalla de inicio**, abrir la aplicación desde ahí, entrar y pulsar **Activar
  notificaciones**.
- **En un ordenador**: igual que en Android, con Chrome, Edge, Firefox o Safari.

Cada dispositivo se activa por separado. **Enviar una prueba**, en **Mi perfil**,
dice si funciona. Al cerrar sesión se desactivan en ese dispositivo: al volver a
entrar, la campana de arriba sale tachada, y la página que abre permite
activarlas otra vez. Quien pulse **Bloquear** sin querer tiene que volver a
permitir las notificaciones de esa página en los ajustes de su navegador o de su
móvil.

## Lo que ve el profesorado

- **Inicio**: primero las clases de hoy, con **Marcar quién no vino** cuando la
  clase ha empezado, y después los próximos 7 días y los últimos 7 días.
- **Calendario**: la semana de las clases que ve, con cuántos vienen. Si ve
  todo el calendario, las suyas están remarcadas.
- **Una fecha de clase**: quién viene por rol y quién ha avisado, solo con el
  nombre (sin correos ni teléfonos), y con la pareja de cada uno. Cuando la
  clase ha empezado, **No vino** marca a un alumno que faltó sin avisar: cuenta
  como ausencia fuera de plazo (sin recuperación) y en tu vista de esa fecha
  sale como **No vino, sin avisar**. **Deshacer** quita una marca puesta por
  error; un aviso que dieron el propio alumno o la escuela se queda. Antes de la
  clase, **Anotar ausencia** apunta a quien le ha dicho que no vendrá.
- **Añadir visitante**, en las fechas que ve: alguien que viene solo a esa clase.
  Puede quitar a quienes añadió; tú puedes quitar a cualquiera.
- **No puedo dar esta clase**, en sus clases que aún no han empezado: te avisa,
  con una nota si quiere. **Sí puedo darla** lo retira, mientras no elijas a otra
  persona.
- **Notas de clase**: **Escribir notas** en una clase que ha empezado, también
  desde **Inicio** el mismo día (mira **Notas de clase**).
- **Vídeos resumen**, si la escuela los usa: **Añadir un vídeo** en una clase
  que ha terminado, también desde **Inicio** el mismo día.
- **Eventos**: los eventos de la escuela, solo para ver, y los próximos en
  Inicio.
- **Mi perfil**: un **enlace de calendario** con las clases que da (y los
  eventos de la escuela, salvo que los quite), para el
  calendario del móvil o del ordenador, cómo quiere enterarse cuando una de sus
  clases se cancela, cambia de hora o sala o la da otra persona, y el teléfono y
  correo de la escuela.

## Lo que ven los alumnos

- **Inicio**: su próxima clase con el botón **No puedo ir** y el plazo para
  avisar a tiempo, un aviso si hay una plaza libre para ellos, las clases de
  los próximos 14 días (y el mes completo con un toque; quien no las quiera ahí
  puede plegarlas), sus recuperaciones y sus clases. La primera vez, una
  tarjeta explica cómo funciona. Con los logros encendidos, también sus semanas seguidas, sus
  insignias y una celebración cuando ganan una nueva.
- **Parejas**: si tienen pareja en una clase, Inicio muestra quién es y avisa
  cuando no puede venir. Solo ven su nombre y si viene. En **Mis clases**,
  **Añadir a mi pareja** la pide con su correo, y las peticiones de otros
  esperan en Inicio un sí o un no. La última palabra la tiene la escuela, que
  también puede apagar las peticiones.
- **Listas de espera**, en **Mis clases**, cuando una clase está llena o no le quedan
  plazas para un rol: **Esperar plaza en una clase llena** los apunta a su lista y **Salir de la lista** los
  saca. No ven quién más espera ni cuántos son.
- **Tablón de anuncios**: donde buscan con quién apuntarse a clase, practicar o
  crear una coreografía, eligiendo opciones. Un punto en el menú y una tarjeta en Inicio avisan de que
  a alguien le interesa su anuncio. Cuando alguien les dice que sí, su correo
  está arriba en el tablón, hasta un mes después de que termine el anuncio.
- **Eventos**: lo que viene, los eventos con fechas por anunciar y, plegados,
  los de los últimos 30 días. Un punto en el menú marca los nuevos. Cada
  evento tiene su cartel, fechas, lugar con enlace al mapa, precio, el botón
  de la escuela para apuntarse o comprar entradas y **Añadir a mi
  calendario**. Los tres próximos del mes que viene salen también en Inicio, y
  sus fechas en la lista de 14 días.
- **Resúmenes**, cuando haya alguno: los vídeos y las notas de sus clases pasadas,
  los más recientes primero, con un filtro por clase y otro para las clases que se
  perdieron. Un punto en el menú marca los nuevos, e **Inicio** muestra los de los
  últimos 7 días.
- **Plazas libres**: las plazas que pueden coger ahora mismo y las que ya han
  cogido o les ha dado la escuela para un día. El número de la pestaña dice
  cuántas hay. Debajo eligen de qué clases quieren enterarse cuando hay plaza, y si
  por notificación, por correo o de las dos formas.
- **Voy a estar fuera**, en Inicio, Mis clases y Mis ausencias: un solo aviso para
  todas sus clases entre dos fechas.
- **Mis ausencias**: las recuperaciones que les quedan (con su último día, si
  caducan), las usadas, el límite de ausencias de la escuela si lo hay, los
  próximos avisos y los pasados por mes, marcados **A tiempo** o **Fuera de
  plazo**, con un enlace al resumen si lo hay.
- **Progreso**: sus clases bailadas, su calendario de actividad, estilos,
  **Mis niveles** (su nivel en cada estilo y en cada rol) y mejores marcas, y todas las insignias con lo que falta para la
  siguiente (mira **Progreso e insignias**), su objetivo del periodo y los
  retos de la escuela (mira **Retos y objetivos**).
- **Mi perfil**: **Mis niveles**, sus insignias (eligen hasta 5 para mostrar primero) y el
  interruptor **Mostrar logros**, y un **enlace de calendario** para añadir sus clases al
  calendario del móvil o del ordenador (en Android se añade desde un ordenador, y
  la tarjeta explica cómo). Se actualiza solo; **Nuevo enlace** lo
  cambia si se compartió por error. Ahí mismo eligen si el
  enlace lleva también los eventos. En **Notificaciones** las activan o desactivan en
  ese móvil u ordenador, ven sus otros dispositivos, envían una prueba y eligen
  cómo enterarse de cada cosa (mira **Cómo llegan los avisos**). **Contactar con
  la escuela** muestra el teléfono y el correo que pusiste en Ajustes.

En el móvil, la barra de abajo tiene **Inicio**, **Clases**, **Plazas** y
**Avance** (la página Progreso); **Eventos**, **Resúmenes**, **Mis ausencias**, **Mi perfil** y
**Contactar con la escuela** están en **Más**.

La aplicación funciona en el móvil desde el navegador, sin descargar nada de una
tienda de aplicaciones. Quien la quiera junto a sus otras aplicaciones pulsa
**Instalar la aplicación**, en el menú de sus iniciales, arriba, o en **Más**. En
Android el navegador suele preguntar y hace el resto; en un iPhone, y en algunos
navegadores de Android, la aplicación enseña los pasos. **Inicio** también lo
propone una vez. En un iPhone hace falta para recibir notificaciones.
