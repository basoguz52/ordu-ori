"""Run only against the disposable backend described in docs/OKUL-SPORLARI-API.md."""
import os
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from school_api import Client, RUN, PASSWORD


def teacher():
    school = admin.call('admin/schools', dict(name='Okul '+os.urandom(6).hex(), district_id=2), 201)['id']
    user = Client()
    login = dict(email=os.urandom(8).hex()+'@example.test', password=PASSWORD)
    application = user.call('register', dict(**login, full_name='Öğretmen', phone_number='05551112233',
        password_confirm=PASSWORD, school_id=school), 201)
    user.call('login', login)
    user.call('panel', expect=403)
    admin.call('admin/teachers/'+str(application['application_id']), dict(status='approved'), method='PUT')
    return school, user, login


admin = Client()
admin.call('login', dict(email=os.environ['TEST_ADMIN_EMAIL'], password=os.environ['TEST_ADMIN_PASSWORD']))
school, user, login = teacher()
second_school, second, _ = teacher()
config = 'admin/config/'
user.call(config+'seasons', dict(name=RUN), 403)
season = admin.call(config+'seasons', dict(name=RUN))['id']
category = dict(name='Yıldız', code='YK', gender='F', born_from='2011-01-01',
                born_until='2014-12-31', active=True, season_id=season)
cat = admin.call(config+'categories', category)['id']
copied = admin.call(config+'seasons', dict(name=RUN+'copy', copy_from=season))['id']
assert not next(c for c in admin.call('panel')['categories'] if c['season_id']==copied)['active']
race = dict(name='Test '+RUN, season_id=season, location='Ordu', starts_at='2099-01-01T10:00',
            registration_start_at='2020-01-01T10:00', registration_end_at='2098-01-01T10:00',
            registration_mode='auto', categories=[dict(category_id=cat, school_limit=1)], published=False)
race['id'] = admin.call(config+'events', race)['id']
path = 'events/'+str(race['id'])+'/entries'
person = dict(first_name='Deneme', last_name='Sporcu', category_id=cat, gender='F',
              license_no=RUN, birth_date='2011-01-01', si_chip_no='')
user.call('athletes', dict(person, birth_date='2010-12-31'), 422)
user.call('athletes', dict(person, gender='M'), 422)
a = user.call('athletes', person)['id']
user.call('athletes', person, 409)
b = user.call('athletes', dict(person, license_no=RUN+'b'))['id']
user.call(path, dict(athlete_ids=[a]), 403)
race['published'] = True
admin.call(config+'events', race)
assert not second.call('panel?school_id='+str(school))['athletes']
second.call('athletes/'+str(a), person, 404, 'PUT')
assert second.call(path, dict(athlete_ids=[a]))['results'][0]['error']
other_session = Client()
other_session.call('login', login)
barrier = Barrier(2)


def enter(pair):
    client, athlete = pair
    barrier.wait(timeout=5)
    return client.call(path, dict(athlete_ids=[athlete]))['results'][0]


with ThreadPoolExecutor(2) as pool:
    responses = list(pool.map(enter, [(user, a), (other_session, b)]))
assert sum('registration_id' in r for r in responses) == 1, responses
assert any('kontenjan' in r.get('error','') for r in responses)
race['categories'][0]['school_limit'] = None
admin.call(config+'events', race)
results = user.call(path, dict(athlete_ids=[a,b]))['results']
assert sum('registration_id' in r for r in results) == 1
race['categories'][0]['school_limit'] = 1
admin.call(config+'events', race, 409)
race['categories'][0]['school_limit'] = None
c = user.call('athletes', dict(person, license_no=RUN+'c', si_chip_no=123))['id']
d = second.call('athletes', dict(person, license_no=RUN+'d', si_chip_no=123))['id']
assert user.call(path, dict(athlete_ids=[c]))['results'][0]['registration_id']
assert 'SI' in second.call(path, dict(athlete_ids=[d]))['results'][0]['error']
entries = user.call('panel')['entries']
assert len(entries) == 3
rid = next(e['id'] for e in entries if e['athlete_id']==a)
second.call(path, dict(registration_id=rid), 409, 'DELETE')
race['registration_mode'] = 'closed'
admin.call(config+'events', race)
user.call(path, dict(registration_id=rid), 403, 'DELETE')
user.call('athletes/'+str(a), dict(person, first_name='Yeni'), method='PUT')
user.call('athletes/'+str(a), {}, method='DELETE')
panel = user.call('panel')
assert len(panel['athletes']) == 2 and all(e['first_name']=='Deneme' for e in panel['entries'])
admin.call(path, dict(registration_id=rid, school_id=school), method='DELETE')
assert len(user.call('panel')['entries']) == 2
print('OK: permissions, date/sex, concurrent limit, duplicates, SI, snapshot, removal, admin override')
