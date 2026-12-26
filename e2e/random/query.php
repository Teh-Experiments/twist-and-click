<?php

// Asks the database for the random run (database.mjs): each line in is a list
// of SQL queries as JSON, each line out is the rows of each, or what failed.

$db = new PDO(
    sprintf('mysql:host=%s;port=%s;charset=utf8mb4', getenv('DB_HOST'), getenv('DB_PORT')),
    getenv('DB_USERNAME'),
    getenv('DB_PASSWORD'),
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false],
);

while (($line = fgets(STDIN)) !== false) {
    try {
        $answer = ['rows' => []];
        foreach (json_decode($line, true, flags: JSON_THROW_ON_ERROR) as $sql) {
            $result = $db->query($sql);
            $answer['rows'][] = $result->columnCount() ? $result->fetchAll() : [];
        }
    } catch (Throwable $e) {
        $answer = ['error' => $e->getMessage()."\n".($sql ?? '')];
    }
    fwrite(STDOUT, json_encode($answer, JSON_INVALID_UTF8_SUBSTITUTE)."\n");
}
