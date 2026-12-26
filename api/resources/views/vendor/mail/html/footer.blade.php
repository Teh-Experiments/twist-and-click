{{-- Laravel's own footer reads its text as Markdown, which would turn a school name with brackets into a link. --}}
<tr>
<td>
<table class="footer" align="center" width="570" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="content-cell" align="center">
<p>{!! trim($slot) !!}</p>
</td>
</tr>
</table>
</td>
</tr>
