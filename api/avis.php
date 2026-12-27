<?php
/* API publique des avis. GET : les avis validés. POST (JSON) : un nouvel avis, invisible tant qu'un admin ne l'a pas validé. */
declare(strict_types=1);
require __DIR__.'/commun.php';

function repondre(int $code, array $corps): never
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    exit(json_encode($corps, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
}

function propre(mixed $v, int $max): string
{
    $s = is_string($v) && mb_check_encoding($v, 'UTF-8') ? $v : '';
    $s = trim(preg_replace('/[^\P{C}\n]/u', '', str_replace("\r\n", "\n", $s)));

    return mb_substr($s, 0, $max);
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        repondre(200, ['avis' => requete("SELECT id, voeu_id, titre, etablissement, note, annee, auteur, texte
            FROM avis WHERE etat = 'valide' ORDER BY annee DESC, id DESC")->fetchAll()]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        repondre(405, ['erreur' => 'Méthode non permise.']);
    }
    // Un formulaire d'un autre site ne peut pas envoyer de JSON sans l'accord du navigateur.
    if (! str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        repondre(415, ['erreur' => 'Format non reconnu.']);
    }
    $brut = file_get_contents('php://input', length: 20001);
    $d = strlen($brut) <= 20000 ? json_decode($brut, true) : null;
    if (! is_array($d)) {
        repondre(400, ['erreur' => 'Envoi illisible.']);
    }
    if (($d['site'] ?? '') !== '') { // champ caché : seul un robot le remplit
        repondre(201, ['ok' => true]);
    }

    $voeu = null;
    foreach (json_decode(file_get_contents(__DIR__.'/../data/voeux.json'), true) as $v) {
        if ($v['id'] === ($d['voeu_id'] ?? null)) {
            $voeu = $v;
        }
    }
    $note = $d['note'] ?? null;
    $annee = $d['annee'] ?? null;
    $texte = propre($d['texte'] ?? '', 3000);
    $erreur = match (true) {
        ! $voeu => 'Ce vœu n’existe plus. Recharge la page.',
        ! is_int($note) || $note < 1 || $note > 5 => 'Choisis une note de 1 à 5.',
        ! is_int($annee) || $annee < 1990 || $annee > (int) date('Y') => 'Indique l’année de ton séjour.',
        mb_strlen($texte) < 20 => 'Écris au moins une phrase (20 caractères).',
        ($d['accord'] ?? false) !== true => 'Coche la case d’accord pour envoyer ton avis.',
        default => null,
    };
    if ($erreur) {
        repondre(422, ['erreur' => $erreur]);
    }
    if (tropDEssais('avis', AVIS_PAR_HEURE) || requete("SELECT COUNT(*) FROM avis WHERE etat = 'attente'")->fetchColumn() >= AVIS_EN_ATTENTE_MAX) {
        repondre(429, ['erreur' => 'Trop d’avis envoyés pour le moment. Réessaie dans une heure.']);
    }
    noterEssai('avis');
    requete('INSERT INTO avis (voeu_id, titre, etablissement, note, annee, auteur, texte, envoye_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
        $voeu['id'], preg_replace('/^\d{4}-/', '', $voeu['full']), $voeu['e'], $note, $annee,
        str_replace("\n", ' ', propre($d['auteur'] ?? '', 60)), $texte, date('c'),
    ]);
    repondre(201, ['ok' => true]);
} catch (Throwable $e) {
    error_log('avis : '.$e->getMessage());
    repondre(500, ['erreur' => 'Les avis sont indisponibles pour le moment. Réessaie plus tard.']);
}
