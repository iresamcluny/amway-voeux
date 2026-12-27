<?php
/* Validation des avis : connexion, puis valider, refuser, retirer ou supprimer. */
declare(strict_types=1);
require __DIR__.'/../api/commun.php';

$https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
session_name('amway_admin');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => $https]);
ini_set('session.use_strict_mode', '1');
session_start();
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'");

function e(mixed $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$_SESSION['jeton'] ??= bin2hex(random_bytes(16));
$erreur = null;
$admin = $_SESSION['admin'] ?? null;
// Un admin supprimé de la base perd l'accès tout de suite.
if ($admin !== null && ! requete('SELECT 1 FROM admins WHERE nom = ?', [$admin])->fetchColumn()) {
    $admin = null;
    unset($_SESSION['admin']);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = is_string($_POST['action'] ?? null) ? $_POST['action'] : '';
    if (! is_string($_POST['jeton'] ?? null) || ! hash_equals($_SESSION['jeton'], $_POST['jeton'])) {
        $erreur = 'La page a expiré. Recommence.';
    } elseif ($action === 'connexion') {
        $nom = is_string($_POST['nom'] ?? null) ? trim($_POST['nom']) : '';
        $mdp = is_string($_POST['mdp'] ?? null) ? $_POST['mdp'] : '';
        if (tropDEssais('connexion', 10)) {
            $erreur = 'Trop d’essais. Réessaie dans une heure.';
        } else {
            $hash = requete('SELECT mot_de_passe FROM admins WHERE nom = ?', [$nom])->fetchColumn();
            // Même durée que le nom existe ou non.
            $ok = password_verify($mdp, $hash ?: password_hash('inconnu', PASSWORD_DEFAULT)) && $hash;
            if ($ok) {
                session_regenerate_id(true);
                $_SESSION['admin'] = $nom;
                $_SESSION['jeton'] = bin2hex(random_bytes(16));
                header('Location: ./');
                exit;
            }
            noterEssai('connexion');
            $erreur = 'Nom ou mot de passe incorrect.';
        }
    } elseif ($admin !== null) {
        $id = (int) ($_POST['id'] ?? 0);
        if ($action === 'deconnexion') {
            session_destroy();
        } elseif ($action === 'supprimer') {
            requete('DELETE FROM avis WHERE id = ?', [$id]);
        } elseif (in_array($action, ['valide', 'refuse', 'attente'], true)) {
            requete('UPDATE avis SET etat = ?, traite_par = ?, traite_le = ? WHERE id = ?', [$action, $admin, date('c'), $id]);
        }
        $vers = is_string($_GET['etat'] ?? null) && in_array($_GET['etat'], ['valide', 'refuse'], true) ? '?etat='.$_GET['etat'] : '';
        header('Location: ./'.$vers);
        exit;
    }
}

$onglets = ['attente' => 'À valider', 'valide' => 'Publiés', 'refuse' => 'Refusés'];
$etat = is_string($_GET['etat'] ?? null) && isset($onglets[$_GET['etat']]) ? $_GET['etat'] : 'attente';
$jeton = '<input type="hidden" name="jeton" value="'.e($_SESSION['jeton']).'">';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Avis à valider, vœux AMWay</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../css/style.css">
</head>
<body class="page-admin">
<main>
<header class="admin-tete">
  <h1>Avis des vœux AMWay</h1>
  <?php if ($admin !== null) { ?>
  <form method="post"><?= $jeton ?><button class="btn" name="action" value="deconnexion">Se déconnecter</button></form>
  <?php } ?>
</header>
<?php if ($erreur) { ?><p class="form-erreur" role="alert"><?= e($erreur) ?></p><?php } ?>
<?php if ($admin === null) { ?>
<form method="post" class="welcome-form admin-connexion">
  <?= $jeton ?>
  <div class="field-row"><label class="field-lbl" for="nom">Nom</label><input type="text" id="nom" name="nom" autocomplete="username" required autofocus></div>
  <div class="field-row"><label class="field-lbl" for="mdp">Mot de passe</label><input type="password" id="mdp" name="mdp" autocomplete="current-password" required></div>
  <div class="form-actions"><button class="btn primary" name="action" value="connexion">Se connecter</button></div>
</form>
<?php } else { ?>
<nav class="admin-onglets">
  <?php foreach ($onglets as $cle => $nom) { ?>
  <a class="btn<?= $cle === $etat ? ' cmp-on' : '' ?>" href="./?etat=<?= $cle ?>"<?= $cle === $etat ? ' aria-current="page"' : '' ?>><?= $nom ?> (<?= (int) requete('SELECT COUNT(*) FROM avis WHERE etat = ?', [$cle])->fetchColumn() ?>)</a>
  <?php } ?>
</nav>
<?php
    $avis = requete('SELECT * FROM avis WHERE etat = ? ORDER BY id DESC', [$etat])->fetchAll();
    if (! $avis) {
        echo '<p class="hint">Aucun avis ici pour l’instant.</p>';
    }
    foreach ($avis as $a) { ?>
<article class="avis">
  <h2><?= e($a['titre']) ?></h2>
  <p class="hint"><?= e($a['etablissement']) ?>, séjour <?= (int) $a['annee'] ?>, note <?= (int) $a['note'] ?>/5, par <?= e($a['auteur'] !== '' ? $a['auteur'] : 'anonyme') ?>, envoyé le <?= e(date('d/m/Y à H:i', strtotime($a['envoye_le']))) ?><?= $a['traite_par'] ? ', traité par '.e($a['traite_par']) : '' ?></p>
  <p class="avis-texte"><?= e($a['texte']) ?></p>
  <form method="post" class="form-actions">
    <?= $jeton ?><input type="hidden" name="id" value="<?= (int) $a['id'] ?>">
    <?php if ($etat !== 'valide') { ?><button class="btn primary" name="action" value="valide">Publier</button><?php } ?>
    <?php if ($etat === 'attente') { ?><button class="btn" name="action" value="refuse">Refuser</button><?php } ?>
    <?php if ($etat === 'valide') { ?><button class="btn" name="action" value="attente">Retirer du site</button><?php } ?>
    <?php if ($etat === 'refuse') { ?><button class="btn hide-on" name="action" value="supprimer">Supprimer définitivement</button><?php } ?>
  </form>
</article>
<?php } } ?>
</main>
</body>
</html>
