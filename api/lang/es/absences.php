<?php

return [
    'cancelled' => 'Esta clase está cancelada, no hace falta avisar.',
    'started' => 'Esta clase ya ha empezado.',
    'not_enrolled' => 'El alumno no está inscrito en esta clase en este periodo.',
    'already' => 'La ausencia ya está avisada.',
    'too_late_to_withdraw' => 'El plazo ha terminado y ya no se puede retirar el aviso. Si al final puedes venir, díselo a la escuela.',
    'limit_reached' => '{1} Ya has usado la única ausencia por periodo que permite la escuela. Ponte en contacto con la escuela.|[2,*] Has llegado al límite de :max ausencias por periodo de la escuela. Ponte en contacto con la escuela.',
    'recovery_used' => 'La escuela ya ha marcado como usada la recuperación de este aviso, así que solo la escuela puede retirarlo. Si al final puedes venir, díselo.',
    'no_recoveries' => 'No quedan recuperaciones por usar.',
    'recovery_day' => 'Como muy tarde, el :date: es cuando acaba el último periodo.',
    'not_started' => 'Esta clase aún no ha empezado. Cuando empiece podrás marcar quién no ha venido.',
    'not_a_no_show' => 'Aquí solo se puede quitar una marca de «no vino» o un aviso que apuntaste tú, antes de la clase. Los demás los quita la escuela.',
    'has_spot' => 'Hay una plaza cogida en :class a la misma hora. Devuélvela primero.',
    'paused' => 'Esta fecha está dentro de una pausa (lesión, viaje...): no hace falta avisar.',
    'dates_changed' => 'La escuela ha cambiado alguna de estas clases mientras tanto. Revisa la lista y vuelve a enviarlo.',
    'some_started' => 'Alguna de estas clases ya ha empezado, y desde la app no se puede avisar de ella. Revisa la lista y vuelve a enviarlo.',
    'remove_used' => ':name ya ha usado la recuperación que ganó con este aviso. Si lo quitas, le queda una recuperación usada sin aviso, y su próximo aviso a tiempo servirá para compensarla.',
    'remove_late' => ':name avisó a tiempo. Si quitas el aviso pierde esa recuperación, y si lo vuelves a anotar contará como fuera de plazo.',
    'remove_cancelled' => 'La clase está cancelada, así que el aviso de :name no se podrá volver a anotar. Si lo quitas y al final hay clase, contaremos con que viene.',
    'remove_theirs' => ':name dio este aviso. Si lo quitas, volveremos a contar con que viene a clase.',
    'remove_covered' => 'Otra persona ya ha cogido la plaza que dejó :name. Si quitas el aviso, habrá una persona de más en ese rol.',
];
