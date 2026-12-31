<?php

return [
    'cancelled' => 'This class is cancelled, so there is nothing to report.',
    'started' => 'This class has already started.',
    'not_enrolled' => 'This student is not enrolled in this class for this term.',
    'already' => 'The absence is already noted.',
    'too_late_to_withdraw' => 'The deadline has passed, so the notice can no longer be withdrawn. Ask the school if you can come after all.',
    'limit_reached' => '{1} You have used the one absence the school allows this term. Please contact the school.|[2,*] You have reached the school\'s limit of :max absences this term. Please contact the school.',
    'recovery_used' => 'The school has already marked this notice\'s recovery as used, so only the school can withdraw it. If you can come after all, let them know.',
    'no_recoveries' => 'There are no recoveries left to use.',
    'recovery_day' => 'No later than :date, when the last term ends.',
    'not_started' => 'This class has not started yet. Once it starts you can mark who did not come.',
    'not_a_no_show' => 'Here you can only remove a "didn\'t come" mark, or a notice you recorded yourself, before the class. The school removes the others.',
    'has_spot' => 'There is a spot taken in :class at the same time. Give that one back first.',
    'paused' => 'This date is in a pause (an injury, a trip...): nothing to report.',
    'dates_changed' => 'The school has changed one of these classes in the meantime. Check the list and send it again.',
    'some_started' => 'One of these classes has already started, so you can\'t give notice for it here. Check the list and send it again.',
    'remove_used' => ':name has already used the recovery this notice gave. If you remove it, one used recovery is left with no notice behind it, and their next notice in time will make up for it.',
    'remove_late' => ':name gave this notice in time. If you remove it they lose that recovery, and if you note it again it will count as late.',
    'remove_cancelled' => 'The class is cancelled, so the notice from :name can\'t be noted again. If you remove it and the class goes ahead after all, they will be expected in it.',
    'remove_theirs' => ':name gave this notice. If you remove it, they will be expected in the class again.',
    'remove_covered' => 'Someone else has already taken the spot :name left. If you remove the notice, there will be one person too many in that role.',
];
