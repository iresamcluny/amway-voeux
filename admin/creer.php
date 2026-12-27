<?php
/* Crée un admin ou change son mot de passe, en ligne de commande seulement :
   sudo -u www-data php /var/www/amway/admin/creer.php prenom */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__.'/../api/commun.php';

$nom = trim($argv[1] ?? '');
if ($nom === '') {
    exit("Usage : php creer.php nom\n");
}
fwrite(STDOUT, "Mot de passe pour $nom (12 caractères au moins, visible à l'écran) : ");
$mdp = trim((string) fgets(STDIN));
if (mb_strlen($mdp) < 12) {
    fwrite(STDERR, "Trop court : 12 caractères au moins.\n");
    exit(1);
}
requete('INSERT OR REPLACE INTO admins VALUES (?, ?)', [$nom, password_hash($mdp, PASSWORD_DEFAULT)]);
echo "Admin « $nom » enregistré.\n";
