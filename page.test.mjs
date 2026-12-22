import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Published page contains the scene, typeface and images',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.ok(html.includes('星河玫瑰'));
  for(const data of ['image/png','font/ttf','image/jpeg']){
    assert.ok(html.includes('data:'+data+';base64,'));
  }
  assert.doesNotMatch(html,/<script[^>]*src=|<link[^>]*href=/);
});
test('All source textures are available',()=>{
  for(const asset of ['glass.jpg','sky.jpg','serif.ttf','rose.png']){
    assert.ok(fs.statSync('src/assets/'+asset).size>0);
  }
});
