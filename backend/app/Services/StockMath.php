<?php

namespace App\Services;

use App\Models\Item;
use App\Models\StockCell;
use Carbon\Carbon;

/* Port of the vanilla app's stock math (index.html):
   - monthly base figures live on the item (monthly_in / monthly_out)
   - daily overrides live in stock_cells ("days" = 31 ints)
   - seed() distributes the BASE-year monthly totals across days
   - openYear()/opening() carry December's closing stock into January */
class StockMath
{
    public const BASE_YEAR = 2026;

    public static function dim(int $y, int $m): int
    {
        return (int) Carbon::create($y, $m + 1, 1)->daysInMonth;
    }

    // how many days of month m in year y may hold seeded figures
    public static function lim(int $y, int $m, ?Carbon $now = null): int
    {
        $now = $now ?: Carbon::now();
        [$ty, $cm, $td] = [$now->year, $now->month - 1, $now->day];
        if ($y < $ty) return self::dim($y, $m);
        if ($y > $ty) return 0;
        if ($m < $cm) return self::dim($y, $m);
        if ($m === $cm) return $td;
        return 0;
    }

    // seed daily array for an item/month with no override
    public static function seed(Item $it, string $type, int $y, int $m, ?Carbon $now = null): array
    {
        $a = array_fill(0, 31, 0);
        if ($y !== self::BASE_YEAR) return $a;
        $tot = (int) (($type === 'in' ? $it->monthly_in : $it->monthly_out)[$m] ?? 0);
        $l = self::lim($y, $m, $now);
        if (!$tot || !$l) return $a;
        if ($type === 'in') { $a[0] = $tot; return $a; }
        for ($k = 0; $k < $tot; $k++) {
            $a[($k * 7 + $it->id * 3 + $m * 5) % $l]++;
        }
        return $a;
    }

    // cells map for one item: "year|month|direction" => days array
    public static function cellMap(Item $it): array
    {
        $map = [];
        foreach (StockCell::where('item_id', $it->id)->get() as $c) {
            $map[$c->year.'|'.$c->month.'|'.$c->direction] = array_map('intval', (array) $c->days);
        }
        return $map;
    }

    public static function grid(Item $it, string $type, int $y, int $m, array $cells, ?Carbon $now = null): array
    {
        $k = $y.'|'.$m.'|'.$type;
        return isset($cells[$k]) ? $cells[$k] : self::seed($it, $type, $y, $m, $now);
    }

    public static function openYear(Item $it, int $y, array $cells, ?Carbon $now = null): int
    {
        if ($y <= $it->opening_year) return 0;
        $b = (int) $it->opening_qty;
        for ($yy = $it->opening_year; $yy < $y; $yy++) {
            for ($m = 0; $m < 12; $m++) {
                $b += array_sum(self::grid($it, 'in', $yy, $m, $cells, $now))
                    - array_sum(self::grid($it, 'out', $yy, $m, $cells, $now));
            }
        }
        return $b;
    }

    // monthly in/out totals for a year (used by dashboard + stocks footer)
    public static function monthlyTotals(Item $it, int $y, array $cells, ?Carbon $now = null): array
    {
        $inn = $out = [];
        for ($m = 0; $m < 12; $m++) {
            $inn[$m] = array_sum(self::grid($it, 'in', $y, $m, $cells, $now));
            $out[$m] = array_sum(self::grid($it, 'out', $y, $m, $cells, $now));
        }
        return [$inn, $out];
    }

    // opening stock at the start of month m in year y
    public static function opening(Item $it, int $y, int $m, array $cells, ?Carbon $now = null): int
    {
        [$inn, $out] = self::monthlyTotals($it, $y, $cells, $now);
        $b = self::openYear($it, $y, $cells, $now);
        if ($y === $it->opening_year && $m >= $it->opening_month) $b += (int) $it->opening_qty;
        for ($k = 0; $k < $m; $k++) $b += $inn[$k] - $out[$k];
        return $b;
    }

    // first month/day where running balance would go negative, or null
    public static function minBal(Item $it, array $cells, ?Carbon $now = null, ?int $ymax = null): ?array
    {
        $ymax = $ymax ?: max(self::BASE_YEAR, (int) ($now ?: Carbon::now())->year) + 1;
        $b = 0;
        for ($y = $it->opening_year; $y <= $ymax; $y++) {
            for ($m = 0; $m < 12; $m++) {
                if ($y === $it->opening_year && $m === $it->opening_month) $b += (int) $it->opening_qty;
                $i = self::grid($it, 'in', $y, $m, $cells, $now);
                $o = self::grid($it, 'out', $y, $m, $cells, $now);
                for ($d = 0; $d < self::dim($y, $m); $d++) {
                    $b += $i[$d] - $o[$d];
                    if ($b < 0) return [$y, $m, $d + 1];
                }
            }
        }
        return null;
    }
}
