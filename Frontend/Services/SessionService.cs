namespace SaludNova.Frontend.Services
{
    public class SessionService
    {
        public int IdUsuario { get; set; }
        public int IdPaciente { get; set; }
        public int IdEspecialista { get; set; }
        public string Nombre { get; set; } = "";
        public string Apellido { get; set; } = "";
        public string Email { get; set; } = "";
        public int IdRol { get; set; }
        public string Token { get; set; } = "";

        public bool EstaAutenticado => IdUsuario > 0;

        public void CerrarSesion()
        {
            IdUsuario = 0;
            IdPaciente = 0;
            IdEspecialista = 0;
            Nombre = "";
            Apellido = "";
            Email = "";
            IdRol = 0;
            Token = "";
        }
    }
}
