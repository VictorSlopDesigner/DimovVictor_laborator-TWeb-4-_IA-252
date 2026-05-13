<?php

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

// Data directory — all flat files live here
define('DATA_DIR', __DIR__ . '/data/');
if (!is_dir(DATA_DIR)) mkdir(DATA_DIR, 0755, true);

$module = $_GET['module'] ?? '';
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
$body   = $method === 'POST' ? json_decode(file_get_contents('php://input'), true) : [];

function respond($payload) {
    echo json_encode($payload);
    exit;
}

function sanitize($str) {
    return htmlspecialchars(trim($str ?? ''), ENT_QUOTES, 'UTF-8');
}

function loadJson($filename) {
    $path = DATA_DIR . $filename;
    if (!file_exists($path)) return null;
    return json_decode(file_get_contents($path), true);
}

function saveJson($filename, $data) {
    file_put_contents(DATA_DIR . $filename, json_encode($data, JSON_PRETTY_PRINT));
}


// ============================================================
//  MODULE: VISITORS
// ============================================================
if ($module === 'visitors') {
    $countFile = DATA_DIR . 'visitors.txt';
    if (!file_exists($countFile)) file_put_contents($countFile, '0');

    if ($action === 'increment') {
        $fp = fopen($countFile, 'c+');
        flock($fp, LOCK_EX);
        $count = intval(fread($fp, 20)) + 1;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, $count);
        flock($fp, LOCK_UN);
        fclose($fp);
        respond(['ok' => true, 'count' => $count]);
    } else {
        respond(['ok' => true, 'count' => intval(file_get_contents($countFile))]);
    }
}


// ============================================================
//  MODULE: FORUM
// ============================================================
if ($module === 'forum') {
    $forumFile = 'forum.json';
    $data = loadJson($forumFile) ?? ['convos' => [], 'comments' => []];

    // ── GET ──────────────────────────────────────────────────
    if ($method === 'GET') {
        if ($action === 'convos') {
            respond(['ok' => true, 'convos' => $data['convos']]);

        } elseif ($action === 'comments') {
            $convoId  = intval($_GET['convoId'] ?? 0);
            $filtered = array_values(array_filter($data['comments'], fn($c) => $c['convoId'] === $convoId));
            respond(['ok' => true, 'comments' => $filtered]);

        } else {
            respond(['ok' => false, 'error' => 'Unknown action']);
        }
    }

    // ── POST ─────────────────────────────────────────────────
    if ($method === 'POST') {
        if ($action === 'new_convo') {
            $title  = sanitize($body['title'] ?? '');
            $author = sanitize($body['author'] ?? 'Anonymous');
            if (!$title) respond(['ok' => false, 'error' => 'No title']);

            $convo = [
                'id'     => time() * 1000 + rand(0, 999),
                'title'  => $title,
                'author' => $author,
                'ts'     => time() * 1000,
            ];
            $data['convos'][] = $convo;
            saveJson($forumFile, $data);
            respond(['ok' => true, 'convo' => $convo]);

        } elseif ($action === 'new_comment') {
            $convoId = intval($body['convoId'] ?? 0);
            $text    = sanitize($body['text'] ?? '');
            $author  = sanitize($body['author'] ?? 'Anonymous');
            if (!$text || !$convoId) respond(['ok' => false, 'error' => 'Missing fields']);

            $comment = [
                'id'        => time() * 1000 + rand(0, 999),
                'convoId'   => $convoId,
                'author'    => $author,
                'text'      => $text,
                'ts'        => time() * 1000,
                'reactions' => (object)[],
            ];
            $data['comments'][] = $comment;
            saveJson($forumFile, $data);
            respond(['ok' => true, 'comment' => $comment]);

        } elseif ($action === 'react') {
            $commentId = intval($body['commentId'] ?? 0);
            $emoji     = $body['emoji'] ?? '';
            if (!$commentId || !$emoji) respond(['ok' => false, 'error' => 'Missing fields']);

            foreach ($data['comments'] as &$c) {
                if ($c['id'] === $commentId) {
                    if (!isset($c['reactions'][$emoji])) $c['reactions'][$emoji] = 0;
                    $c['reactions'][$emoji]++;
                    break;
                }
            }
            saveJson($forumFile, $data);
            respond(['ok' => true]);

        } else {
            respond(['ok' => false, 'error' => 'Unknown action']);
        }
    }
}

//clicker
if ($module === 'clicker') {
    $clickerFile = 'clicker.json';
    $data = loadJson($clickerFile) ?? [];

    if ($method === 'GET') {
        $user  = preg_replace('/[^a-zA-Z0-9_\- ]/', '', trim($_GET['user'] ?? ''));
        if (!$user) respond(['ok' => false, 'error' => 'No user']);
        $entry = $data[$user] ?? ['personalBest' => 0, 'upgrades' => []];
        respond(['ok' => true, 'data' => $entry]);
    }

    if ($method === 'POST' && $action === 'save') {
        $user     = preg_replace('/[^a-zA-Z0-9_\- ]/', '', trim($body['user'] ?? ''));
        $score    = intval($body['score'] ?? 0);
        $upgrades = $body['upgrades'] ?? [];
        if (!$user) respond(['ok' => false, 'error' => 'No user']);

        $entry = $data[$user] ?? ['personalBest' => 0, 'upgrades' => []];
        if ($score > $entry['personalBest']) $entry['personalBest'] = $score;
        $entry['upgrades'] = $upgrades;
        $data[$user] = $entry;
        saveJson($clickerFile, $data);
        respond(['ok' => true, 'personalBest' => $entry['personalBest']]);
    }
}

respond(['ok' => false, 'error' => 'Unknown module']); 
