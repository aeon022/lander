<?php
declare(strict_types=1);

/**
 * Guides that ship with Lander (src/guides/*.md, pictures in public/guides/) and the Obsidian downloads.
 * Counterpart of Orbiter's routes/help.js and routes/obsidian.js.
 */
final class Guides
{
    private const EVERYONE = [
        'erste-schritte' => 'Erste Schritte', 'beitraege' => 'Beiträge schreiben und veröffentlichen', 'medien' => 'Bilder und Dateien',
        'notizen' => 'Notizen und To-dos', 'eingang' => 'Eingang', 'konto' => 'Konto und Sicherheit',
    ];
    private const ADMINS = [
        'sammlungen' => 'Sammlungen und Felder', 'benutzer' => 'Benutzer und Rollen', 'website' => 'Die Website aktualisieren',
        'import' => 'Inhalte importieren', 'einstellungen' => 'Einstellungen, Sicherung und Updates',
    ];
    private const PLUGIN_FILES = ['main.js', 'manifest.json', 'LICENSE'];

    /** The guide text with this server's address; picture paths get the subfolder prefix. */
    private static function text(string $name, string $base, string $server): string
    {
        $md = (string)file_get_contents(__DIR__ . "/guides/$name.md");
        return str_replace(['](/guides/', '{{server}}'], ["]($base/guides/", $server], $md);
    }

    /** @return list<array{slug:string,data:array,updated_at:string}> */
    public static function builtIn(bool $admin, bool $obsidian, string $base, string $server): array
    {
        $out = [];
        $add = function (string $slug, string $title, string $group, int $n) use (&$out, $base, $server): void {
            $out[] = ['slug' => "lander-$slug", 'data' => ['title' => $title, 'gruppe' => $group, 'reihenfolge' => $n, 'body' => self::text($slug, $base, $server)], 'updated_at' => ''];
        };
        $i = 0;
        foreach (self::EVERYONE as $slug => $title) $add($slug, $title, 'Lander', $i++);
        if ($obsidian) $add('obsidian', 'Obsidian: schreiben und abgleichen', 'Lander', $i);
        if ($admin) { $i = 0; foreach (self::ADMINS as $slug => $title) $add($slug, $title, 'Lander: Verwaltung', $i++); }
        return $out;
    }

    /** Sends the plugin alone ('plugin') or a ready-made vault set up for this server ('vault'). */
    public static function download(string $what, string $tmpDir, string $base, string $server, array $collections): void
    {
        $files = [];
        $dir = $what === 'vault' ? 'Orbiter-Vault/.obsidian/plugins/orbiter' : 'orbiter';
        foreach (self::PLUGIN_FILES as $f) $files["$dir/$f"] = (string)file_get_contents(__DIR__ . "/obsidian/$f");
        if ($what === 'vault') {
            $settings = ['url' => $server, 'folder' => 'Orbiter', 'collection' => in_array('posts', $collections, true) ? 'posts' : ($collections[0] ?? 'posts'), 'library' => 'Literatur.json'];
            $files["$dir/data.json"] = (string)json_encode($settings, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            $files['Orbiter-Vault/.obsidian/community-plugins.json'] = '["orbiter"]';
            // the same guide, without pictures
            $files['Orbiter-Vault/Anleitung.md'] = "# Orbiter in Obsidian\n\n" . preg_replace('/^ *!\[.*\n\n/m', '', self::text('obsidian', $base, $server));
            $files['Orbiter-Vault/Literatur.json'] = '[]';
        }
        $zip = tempnam($tmpDir, 'obs');
        $z = new ZipArchive();
        if ($zip === false || $z->open($zip, ZipArchive::OVERWRITE) !== true) throw new RuntimeException('Cannot create ZIP');
        foreach ($files as $name => $data) $z->addFromString($name, $data);
        $z->close();
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="orbiter-' . ($what === 'vault' ? 'vault' : 'obsidian-plugin') . '.zip"');
        header('Content-Length: ' . filesize($zip));
        readfile($zip);
        unlink($zip);
    }
}
