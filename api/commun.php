<?php
/* Base des avis (SQLite), partagée par l'API publique et la page d'administration.
   Le fichier est hors du dossier servi par Apache : AMWAY_DONNEES, sinon /var/lib/amway. */
declare(strict_types=1);

const AVIS_PAR_HEURE = 15;     // par adresse : le réseau d'un campus en partage une seule
const AVIS_EN_ATTENTE_MAX = 500;

function base(): PDO
{
    static $pdo = null;
    if ($pdo) {
        return $pdo;
    }
    $dossier = getenv('AMWAY_DONNEES') ?: ($_SERVER['AMWAY_DONNEES'] ?? '/var/lib/amway');
    $pdo = new PDO('sqlite:'.$dossier.'/avis.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec("CREATE TABLE IF NOT EXISTS avis (
        id INTEGER PRIMARY KEY, voeu_id INTEGER NOT NULL, titre TEXT NOT NULL, etablissement TEXT NOT NULL,
        note INTEGER NOT NULL, annee INTEGER NOT NULL, auteur TEXT NOT NULL, texte TEXT NOT NULL,
        etat TEXT NOT NULL DEFAULT 'attente', envoye_le TEXT NOT NULL, traite_par TEXT, traite_le TEXT)");
    $pdo->exec('CREATE TABLE IF NOT EXISTS admins (nom TEXT PRIMARY KEY, mot_de_passe TEXT NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS essais (genre TEXT NOT NULL, empreinte TEXT NOT NULL, le INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)');

    return $pdo;
}

function requete(string $sql, array $valeurs = []): PDOStatement
{
    $r = base()->prepare($sql);
    $r->execute($valeurs);

    return $r;
}

/* Limite les envois et les essais de mot de passe. On garde une empreinte salée de l'adresse, effacée au premier essai qui suit une heure plus tard. */
function empreinte(): string
{
    requete("INSERT OR IGNORE INTO reglages VALUES ('sel', ?)", [bin2hex(random_bytes(16))]);
    $sel = requete("SELECT valeur FROM reglages WHERE cle = 'sel'")->fetchColumn();

    return hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $sel);
}

function tropDEssais(string $genre, int $max): bool
{
    requete('DELETE FROM essais WHERE le < ?', [time() - 3600]);

    return requete('SELECT COUNT(*) FROM essais WHERE genre = ? AND empreinte = ?', [$genre, empreinte()])->fetchColumn() >= $max;
}

function noterEssai(string $genre): void
{
    requete('INSERT INTO essais VALUES (?, ?, ?)', [$genre, empreinte(), time()]);
}
