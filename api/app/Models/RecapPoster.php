<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** A still from a recap video as a small data URL (App\Support\System\DataImage), apart from the recap so lists do not load it. */
#[Fillable(['session_recap_id', 'image', 'fingerprint'])]
class RecapPoster extends Model {}
