using StudyRoomReservation.Server.Models;
using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Services;

public class FirestoreService
{
    private readonly FirestoreDb _firestore;

    public FirestoreService(FirestoreDb firestore)
    {
        _firestore = firestore;
    }

    public FirestoreDb Db => _firestore;

    public async Task AddAsync<T>(string collection, string documentId, T data)
    {
        await _firestore
            .Collection(collection)
            .Document(documentId)
            .SetAsync(data);
    }

    public async Task<string> AddAutoIdAsync<T>(string collection, T data)
    {
        var docRef = await _firestore
            .Collection(collection)
            .AddAsync(data);
        return docRef.Id;
    }

    public async Task<T?> GetAsync<T>(string collection, string documentId)
    {
        var snapshot = await _firestore
            .Collection(collection)
            .Document(documentId)
            .GetSnapshotAsync();

        if (!snapshot.Exists)
            return default;

        return snapshot.ConvertTo<T>();
    }

    public async Task<List<T>> GetAllAsync<T>(string collection)
    {
        var snapshot = await _firestore
            .Collection(collection)
            .GetSnapshotAsync();

        return snapshot.Documents
            .Select(d => d.ConvertTo<T>())
            .ToList();
    }

    public async Task<List<T>> QueryEqualAsync<T>(string collection, string field, object value)
    {
        var snapshot = await _firestore
            .Collection(collection)
            .WhereEqualTo(field, value)
            .GetSnapshotAsync();

        return snapshot.Documents
            .Select(d => d.ConvertTo<T>())
            .ToList();
    }

    public async Task UpdateAsync<T>(string collection, string documentId, T data)
    {
        await _firestore
            .Collection(collection)
            .Document(documentId)
            .SetAsync(data, SetOptions.MergeAll);
    }

    public async Task DeleteAsync(string collection, string documentId)
    {
        await _firestore
            .Collection(collection)
            .Document(documentId)
            .DeleteAsync();
    }

    public async Task CreateStudentAsync(
        string userId,
        Kullanici user,
        Ogrenci student)
    {
        var batch = _firestore.StartBatch();

        var userDocument = _firestore
            .Collection("kullanicilar")
            .Document(userId);

        var studentDocument = _firestore
            .Collection("ogrenciler")
            .Document(userId);

        batch.Create(userDocument, user);
        batch.Create(studentDocument, student);

        await batch.CommitAsync();
    }

    public async Task<SistemAyarlari?> GetSystemSettingsAsync()
    {
        var snapshot = await _firestore
            .Collection("sistemAyarlari")
            .Document("genel")
            .GetSnapshotAsync();

        if (!snapshot.Exists)
            return null;

        return snapshot.ConvertTo<SistemAyarlari>();
    }

    public async Task<SistemAyarlari> GetOrCreateDefaultSettingsAsync()
    {
        var existing = await GetSystemSettingsAsync();
        if (existing != null)
            return existing;

        var defaults = new SistemAyarlari
        {
            Id = "genel",
            GunlukRezervasyonKotasi = 2,
            HaftalikRezervasyonKotasi = 10,
            KilitSuresiSaniye = 120,
            CheckinToleransDakika = 15,
            IptalSinirDakika = 30,
            AskiCezaLimiti = 3,
            AskiSuresiGun = 7,
            CezaSilinmeGun = 14,
            GenelToleransModu = false
        };

        await AddAsync("sistemAyarlari", "genel", defaults);
        return defaults;
    }

    public static string BuildSlotId(string masaId, string seansId, string tarih)
    {
        return $"{masaId}_{seansId}_{tarih}";
    }
}
